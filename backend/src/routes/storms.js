const express = require('express');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { generateAndSaveAd } = require('../services/adGenerationService');

const router = express.Router();

// GET /api/storms
router.get('/', authenticate, async (req, res, next) => {
  try {
    const {
      limit = 20,
      offset = 0,
      event_type,
      severity,
      service_area_id,
      since,
    } = req.query;

    let query = `
      SELECT se.*, sa.name as service_area_name
      FROM storm_events se
      LEFT JOIN service_areas sa ON sa.id = se.service_area_id
      WHERE se.user_id = $1
    `;
    const params = [req.user.id];

    if (event_type) {
      params.push(event_type);
      query += ` AND se.event_type = $${params.length}`;
    }
    if (severity) {
      params.push(severity);
      query += ` AND se.severity = $${params.length}`;
    }
    if (service_area_id) {
      params.push(service_area_id);
      query += ` AND se.service_area_id = $${params.length}`;
    }
    if (since) {
      params.push(since);
      query += ` AND se.event_start >= $${params.length}`;
    }

    query += ` ORDER BY se.event_start DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const { rows } = await db.query(query, params);

    const { rows: countRows } = await db.query(
      'SELECT COUNT(*) FROM storm_events WHERE user_id = $1',
      [req.user.id]
    );

    res.json({
      storms: rows,
      total: parseInt(countRows[0].count),
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/storms/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT se.*, sa.name as service_area_name, sa.radius_miles
       FROM storm_events se
       LEFT JOIN service_areas sa ON sa.id = se.service_area_id
       WHERE se.id = $1 AND se.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Storm event not found' });
    }

    // Get related ads
    const { rows: ads } = await db.query(
      'SELECT id, headline, status, created_at FROM generated_ads WHERE storm_event_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );

    res.json({ ...rows[0], ads });
  } catch (err) {
    next(err);
  }
});

// POST /api/storms/:id/generate-ad
router.post('/:id/generate-ad', authenticate, async (req, res, next) => {
  try {
    const { tone, numVariants, callToAction } = req.body;

    const ad = await generateAndSaveAd(req.params.id, req.user.id, {
      tone: tone || 'urgent',
      numVariants: numVariants || 3,
      callToAction: callToAction || 'LEARN_MORE',
    });

    res.status(201).json(ad);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
