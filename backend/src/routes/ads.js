const express = require('express');
const { body } = require('express-validator');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { generateAdImage } = require('../services/imageService');
const { regenerateAd } = require('../services/adGenerationService');

const router = express.Router();

// GET /api/ads
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { limit = 20, offset = 0, status } = req.query;
    let query = `
      SELECT ga.*, se.event_type, se.hail_size_inches, se.location_name, sa.name as service_area_name
      FROM generated_ads ga
      LEFT JOIN storm_events se ON se.id = ga.storm_event_id
      LEFT JOIN service_areas sa ON sa.id = ga.service_area_id
      WHERE ga.user_id = $1
    `;
    const params = [req.user.id];

    if (status) {
      params.push(status);
      query += ` AND ga.status = $${params.length}`;
    }

    query += ` ORDER BY ga.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const { rows } = await db.query(query, params);
    const { rows: total } = await db.query(
      'SELECT COUNT(*) FROM generated_ads WHERE user_id = $1',
      [req.user.id]
    );

    res.json({ ads: rows, total: parseInt(total[0].count) });
  } catch (err) {
    next(err);
  }
});

// GET /api/ads/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT ga.*, se.event_type, se.hail_size_inches, se.location_name, se.event_start,
              sa.name as service_area_name, sa.state_code
       FROM generated_ads ga
       LEFT JOIN storm_events se ON se.id = ga.storm_event_id
       LEFT JOIN service_areas sa ON sa.id = ga.service_area_id
       WHERE ga.id = $1 AND ga.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// POST /api/ads/:id/generate-image
router.post('/:id/generate-image', authenticate, async (req, res, next) => {
  try {
    const { rows: adRows } = await db.query(
      `SELECT ga.*, se.*, sa.name as service_area_name, sa.radius_miles
       FROM generated_ads ga
       LEFT JOIN storm_events se ON se.id = ga.storm_event_id
       LEFT JOIN service_areas sa ON sa.id = ga.service_area_id
       WHERE ga.id = $1 AND ga.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (adRows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const ad = adRows[0];
    const event = {
      id: ad.storm_event_id,
      event_type: ad.event_type,
      hail_size_inches: ad.hail_size_inches,
      wind_speed_mph: ad.wind_speed_mph,
      location_name: ad.location_name,
      severity: ad.severity,
      lat: ad.lat,
      lng: ad.lng,
    };
    const serviceArea = {
      name: ad.service_area_name,
      radius_miles: ad.radius_miles,
      center_lat: ad.center_lat,
      center_lng: ad.center_lng,
    };

    const { imageUrl, s3Key } = await generateAdImage(event, serviceArea);

    await db.query(
      'UPDATE generated_ads SET image_url = $1, image_s3_key = $2 WHERE id = $3',
      [imageUrl, s3Key, req.params.id]
    );

    res.json({ imageUrl, s3Key });
  } catch (err) {
    next(err);
  }
});

// POST /api/ads/:id/preview (returns HTML preview)
router.post('/:id/preview', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT * FROM generated_ads WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const ad = rows[0];
    res.json({
      preview: {
        headline: ad.headline,
        primary_text: ad.primary_text,
        description: ad.description,
        call_to_action: ad.call_to_action,
        image_url: ad.image_url,
        variants: ad.ad_variants,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ads/:id/publish
router.post('/:id/publish', authenticate, async (req, res, next) => {
  try {
    const facebookService = require('../services/facebookService');
    const { dailyBudget, pageId, destinationUrl, campaignName } = req.body;

    const { rows: adRows } = await db.query(
      `SELECT ga.*, se.*, sa.name as service_area_name, sa.radius_miles, sa.center_lat, sa.center_lng, sa.zip_codes, sa.cities
       FROM generated_ads ga
       LEFT JOIN storm_events se ON se.id = ga.storm_event_id
       LEFT JOIN service_areas sa ON sa.id = ga.service_area_id
       WHERE ga.id = $1 AND ga.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (adRows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const adData = adRows[0];
    const targetAudience = adData.target_audience || {};

    const adForFb = {
      headline: adData.headline,
      primary_text: adData.primary_text,
      description: adData.description,
      call_to_action: adData.call_to_action,
      image_url: adData.image_url,
      target_audience: {
        ...targetAudience,
        center_lat: adData.center_lat,
        center_lng: adData.center_lng,
        zip_codes: adData.zip_codes,
        cities: adData.cities,
      },
    };

    const { rows: metaAccounts } = await db.query(
      "SELECT meta_page_id FROM connected_accounts WHERE user_id = $1 AND provider = 'meta'",
      [req.user.id]
    );

    const campaignOptions = {
      name: campaignName || `Storm Ad - ${adData.location_name || adData.service_area_name}`,
      dailyBudget: dailyBudget || 10,
      pageId: pageId || metaAccounts[0]?.meta_page_id,
      destinationUrl,
    };

    const { fbCampaignId, fbAdSetId, fbAdId } = await facebookService.createCampaign(
      req.user.id,
      adForFb,
      campaignOptions
    );

    const { rows: campaignRows } = await db.query(
      `INSERT INTO facebook_campaigns
         (user_id, generated_ad_id, storm_event_id, fb_campaign_id, fb_adset_id, fb_ad_id,
          campaign_name, status, daily_budget, targeting)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9)
       RETURNING *`,
      [
        req.user.id,
        req.params.id,
        adData.storm_event_id,
        fbCampaignId,
        fbAdSetId,
        fbAdId,
        campaignOptions.name,
        dailyBudget || 10,
        JSON.stringify(adForFb.target_audience),
      ]
    );

    await db.query(
      "UPDATE generated_ads SET status = 'published' WHERE id = $1",
      [req.params.id]
    );

    res.status(201).json(campaignRows[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /api/ads/:id
router.put(
  '/:id',
  authenticate,
  [
    body('headline').optional().isLength({ max: 40 }),
    body('primary_text').optional().isLength({ max: 500 }),
    body('description').optional().isLength({ max: 30 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { headline, primary_text, description, call_to_action, status } = req.body;

      const { rows } = await db.query(
        `UPDATE generated_ads SET
          headline = COALESCE($1, headline),
          primary_text = COALESCE($2, primary_text),
          description = COALESCE($3, description),
          call_to_action = COALESCE($4, call_to_action),
          status = COALESCE($5, status)
         WHERE id = $6 AND user_id = $7
         RETURNING *`,
        [headline, primary_text, description, call_to_action, status, req.params.id, req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Ad not found' });
      }

      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
