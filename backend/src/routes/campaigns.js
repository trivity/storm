const express = require('express');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const facebookService = require('../services/facebookService');
const { decrypt } = require('../config/encryption');

const router = express.Router();

async function getMetaToken(userId) {
  const { rows } = await db.query(
    "SELECT access_token FROM connected_accounts WHERE user_id = $1 AND provider = 'meta' AND is_active = TRUE",
    [userId]
  );
  if (rows.length === 0) throw Object.assign(new Error('Meta not connected'), { status: 400 });
  return decrypt(rows[0].access_token);
}

// GET /api/campaigns
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { limit = 20, offset = 0, status } = req.query;
    let query = `
      SELECT fc.*, ga.headline, ga.image_url, se.event_type, se.location_name,
             (SELECT SUM(spend) FROM performance_metrics WHERE campaign_id = fc.id) as total_spend,
             (SELECT SUM(leads) FROM performance_metrics WHERE campaign_id = fc.id) as total_leads
      FROM facebook_campaigns fc
      LEFT JOIN generated_ads ga ON ga.id = fc.generated_ad_id
      LEFT JOIN storm_events se ON se.id = fc.storm_event_id
      WHERE fc.user_id = $1
    `;
    const params = [req.user.id];

    if (status) {
      params.push(status);
      query += ` AND fc.status = $${params.length}`;
    }

    query += ` ORDER BY fc.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/campaigns/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT fc.*, ga.headline, ga.primary_text, ga.image_url, ga.call_to_action,
              se.event_type, se.hail_size_inches, se.location_name, se.event_start
       FROM facebook_campaigns fc
       LEFT JOIN generated_ads ga ON ga.id = fc.generated_ad_id
       LEFT JOIN storm_events se ON se.id = fc.storm_event_id
       WHERE fc.id = $1 AND fc.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    // Get recent metrics
    const { rows: metrics } = await db.query(
      `SELECT * FROM performance_metrics WHERE campaign_id = $1
       ORDER BY date DESC LIMIT 30`,
      [req.params.id]
    );

    res.json({ ...rows[0], metrics });
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/pause
router.post('/:id/pause', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT * FROM facebook_campaigns WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Campaign not found' });

    const campaign = rows[0];
    const token = await getMetaToken(req.user.id);
    await facebookService.pauseCampaign(campaign.fb_campaign_id, token);

    await db.query(
      "UPDATE facebook_campaigns SET status = 'paused' WHERE id = $1",
      [req.params.id]
    );

    res.json({ message: 'Campaign paused', status: 'paused' });
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/resume
router.post('/:id/resume', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT * FROM facebook_campaigns WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Campaign not found' });

    const campaign = rows[0];
    const token = await getMetaToken(req.user.id);
    await facebookService.resumeCampaign(campaign.fb_campaign_id, token);

    await db.query(
      "UPDATE facebook_campaigns SET status = 'active' WHERE id = $1",
      [req.params.id]
    );

    res.json({ message: 'Campaign resumed', status: 'active' });
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/activate (actually push live)
router.post('/:id/activate', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT * FROM facebook_campaigns WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Campaign not found' });

    const campaign = rows[0];
    const token = await getMetaToken(req.user.id);
    await facebookService.activateCampaign(
      campaign.fb_campaign_id,
      campaign.fb_adset_id,
      campaign.fb_ad_id,
      token
    );

    await db.query(
      "UPDATE facebook_campaigns SET status = 'active', published_at = NOW() WHERE id = $1",
      [req.params.id]
    );

    res.json({ message: 'Campaign activated', status: 'active' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
