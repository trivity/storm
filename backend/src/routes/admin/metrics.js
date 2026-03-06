const express = require('express');
const db = require('../../config/database');
const { requireAdmin } = require('../../middleware/adminAuth');

const router = express.Router();

// GET /api/admin/metrics/overview  — platform-wide stats
router.get('/overview', requireAdmin, async (req, res, next) => {
  try {
    const [users, storms, ads, campaigns, revenue] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE subscription_status = 'active') as active,
          COUNT(*) FILTER (WHERE subscription_status = 'trial') as trial,
          COUNT(*) FILTER (WHERE subscription_status = 'cancelled') as cancelled,
          COUNT(*) FILTER (WHERE subscription_tier = 'starter') as starter,
          COUNT(*) FILTER (WHERE subscription_tier = 'professional') as professional,
          COUNT(*) FILTER (WHERE subscription_tier = 'enterprise') as enterprise,
          COUNT(*) FILTER (WHERE is_suspended = TRUE) as suspended,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days') as new_30d,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days') as new_7d
        FROM users WHERE role = 'user'
      `),
      db.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE event_start > NOW() - INTERVAL '30 days') as last_30d,
          COUNT(*) FILTER (WHERE event_type = 'hail') as hail,
          COUNT(*) FILTER (WHERE event_type = 'wind') as wind
        FROM storm_events
      `),
      db.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'published') as published,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days') as last_30d
        FROM generated_ads
      `),
      db.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'active') as active,
          COUNT(*) FILTER (WHERE status = 'paused') as paused
        FROM facebook_campaigns
      `),
      db.query(`
        SELECT
          COALESCE(SUM(spend), 0) as total_ad_spend,
          COALESCE(SUM(leads), 0) as total_leads,
          COALESCE(SUM(impressions), 0) as total_impressions
        FROM performance_metrics
        WHERE date > NOW() - INTERVAL '30 days'
      `),
    ]);

    // Monthly revenue estimate
    const { rows: mrr } = await db.query(`
      SELECT
        SUM(CASE
          WHEN subscription_tier = 'starter'      THEN 49.99
          WHEN subscription_tier = 'professional' THEN 99.99
          WHEN subscription_tier = 'enterprise'   THEN 299.00
          ELSE 0
        END) as mrr
      FROM users
      WHERE subscription_status = 'active' AND role = 'user'
    `);

    res.json({
      users: users.rows[0],
      storms: storms.rows[0],
      ads: ads.rows[0],
      campaigns: campaigns.rows[0],
      performance: revenue.rows[0],
      mrr: parseFloat(mrr.rows[0].mrr || 0),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/metrics/signups  — signups over time
router.get('/signups', requireAdmin, async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const { rows } = await db.query(
      `SELECT
         DATE(created_at) as date,
         COUNT(*) as signups,
         COUNT(*) FILTER (WHERE subscription_tier = 'starter') as starter,
         COUNT(*) FILTER (WHERE subscription_tier = 'professional') as professional,
         COUNT(*) FILTER (WHERE subscription_tier = 'enterprise') as enterprise
       FROM users
       WHERE created_at > NOW() - INTERVAL '${parseInt(days)} days' AND role = 'user'
       GROUP BY DATE(created_at)
       ORDER BY date ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/metrics/storms  — storm events over time
router.get('/storms', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT
         DATE(event_start) as date,
         COUNT(*) as total,
         COUNT(*) FILTER (WHERE event_type = 'hail') as hail,
         COUNT(*) FILTER (WHERE ad_generated = TRUE) as ads_generated
       FROM storm_events
       WHERE event_start > NOW() - INTERVAL '30 days'
       GROUP BY DATE(event_start)
       ORDER BY date ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
