const express = require('express');
const { body } = require('express-validator');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

const router = express.Router();

const SUBSCRIPTION_LIMITS = {
  starter: 5,
  professional: 25,
  enterprise: Infinity,
};

// POST /api/service-areas
router.post(
  '/',
  authenticate,
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('state_code').isLength({ min: 2, max: 2 }).withMessage('Valid state code required'),
    body('center_lat').optional().isFloat({ min: -90, max: 90 }),
    body('center_lng').optional().isFloat({ min: -180, max: 180 }),
    body('radius_miles').optional().isInt({ min: 1, max: 200 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      // Check subscription limits
      const { rows: countRows } = await db.query(
        'SELECT COUNT(*) as count, u.subscription_tier FROM service_areas sa JOIN users u ON u.id = sa.user_id WHERE sa.user_id = $1 AND sa.is_active = TRUE GROUP BY u.subscription_tier',
        [req.user.id]
      );

      const currentCount = parseInt(countRows[0]?.count || 0);
      const tier = req.user.subscription_tier;
      const limit = SUBSCRIPTION_LIMITS[tier];

      if (currentCount >= limit) {
        return res.status(403).json({
          error: `Subscription limit reached. ${tier} plan allows up to ${limit} service areas.`,
          limit,
          current: currentCount,
        });
      }

      const { name, zip_codes, cities, state_code, center_lat, center_lng, radius_miles, polygon } = req.body;

      const { rows } = await db.query(
        `INSERT INTO service_areas (user_id, name, zip_codes, cities, state_code, center_lat, center_lng, radius_miles, polygon)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [req.user.id, name, zip_codes || [], cities || [], state_code, center_lat, center_lng, radius_miles || 25, polygon ? JSON.stringify(polygon) : null]
      );

      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/service-areas
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT sa.*,
              (SELECT COUNT(*) FROM storm_events WHERE service_area_id = sa.id) as total_storm_events,
              (SELECT COUNT(*) FROM storm_events WHERE service_area_id = sa.id AND event_start > NOW() - INTERVAL '30 days') as recent_storms
       FROM service_areas sa
       WHERE sa.user_id = $1
       ORDER BY sa.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/service-areas/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT * FROM service_areas WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Service area not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /api/service-areas/:id
router.put(
  '/:id',
  authenticate,
  [
    body('name').optional().notEmpty(),
    body('state_code').optional().isLength({ min: 2, max: 2 }),
    body('radius_miles').optional().isInt({ min: 1, max: 200 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, zip_codes, cities, state_code, center_lat, center_lng, radius_miles, polygon, is_active } = req.body;

      const { rows } = await db.query(
        `UPDATE service_areas SET
          name = COALESCE($1, name),
          zip_codes = COALESCE($2, zip_codes),
          cities = COALESCE($3, cities),
          state_code = COALESCE($4, state_code),
          center_lat = COALESCE($5, center_lat),
          center_lng = COALESCE($6, center_lng),
          radius_miles = COALESCE($7, radius_miles),
          polygon = COALESCE($8, polygon),
          is_active = COALESCE($9, is_active)
         WHERE id = $10 AND user_id = $11
         RETURNING *`,
        [name, zip_codes, cities, state_code, center_lat, center_lng, radius_miles, polygon ? JSON.stringify(polygon) : null, is_active, req.params.id, req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Service area not found' });
      }

      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/service-areas/:id
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'DELETE FROM service_areas WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Service area not found' });
    }

    res.json({ message: 'Service area deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /api/service-areas/:id/storms
router.get('/:id/storms', authenticate, async (req, res, next) => {
  try {
    const { limit = 20, offset = 0, event_type } = req.query;

    let query = `
      SELECT se.* FROM storm_events se
      JOIN service_areas sa ON sa.id = se.service_area_id
      WHERE se.service_area_id = $1 AND sa.user_id = $2
    `;
    const params = [req.params.id, req.user.id];

    if (event_type) {
      query += ` AND se.event_type = $${params.length + 1}`;
      params.push(event_type);
    }

    query += ` ORDER BY se.event_start DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
