const express = require('express');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/metrics/aggregated
router.get('/aggregated', authenticate, async (req, res, next) => {
  try {
    const { since = '30', until } = req.query;
    const daysAgo = parseInt(since);
    const startDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const endDate = until || new Date().toISOString().split('T')[0];

    const { rows: totals } = await db.query(
      `SELECT
         COALESCE(SUM(impressions), 0) as total_impressions,
         COALESCE(SUM(clicks), 0) as total_clicks,
         COALESCE(SUM(leads), 0) as total_leads,
         COALESCE(SUM(spend), 0) as total_spend,
         CASE WHEN SUM(impressions) > 0 THEN ROUND((SUM(clicks)::numeric / SUM(impressions)) * 100, 4) ELSE 0 END as avg_ctr,
         CASE WHEN SUM(clicks) > 0 THEN ROUND(SUM(spend) / SUM(clicks), 2) ELSE 0 END as avg_cpc,
         CASE WHEN SUM(leads) > 0 THEN ROUND(SUM(spend) / SUM(leads), 2) ELSE 0 END as avg_cpl
       FROM performance_metrics
       WHERE user_id = $1 AND date BETWEEN $2 AND $3`,
      [req.user.id, startDate, endDate]
    );

    const { rows: daily } = await db.query(
      `SELECT date, SUM(impressions) as impressions, SUM(clicks) as clicks,
              SUM(leads) as leads, SUM(spend) as spend
       FROM performance_metrics
       WHERE user_id = $1 AND date BETWEEN $2 AND $3
       GROUP BY date ORDER BY date ASC`,
      [req.user.id, startDate, endDate]
    );

    const { rows: stormCount } = await db.query(
      `SELECT COUNT(*) as count FROM storm_events
       WHERE user_id = $1 AND event_start >= NOW() - INTERVAL '${daysAgo} days'`,
      [req.user.id]
    );

    const { rows: adCount } = await db.query(
      `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published
       FROM generated_ads WHERE user_id = $1`,
      [req.user.id]
    );

    res.json({
      period: { since: startDate, until: endDate, days: daysAgo },
      totals: totals[0],
      daily,
      storm_count: parseInt(stormCount[0].count),
      ad_count: adCount[0],
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/metrics/by-campaign
router.get('/by-campaign', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT fc.id, fc.campaign_name, fc.status, fc.daily_budget, fc.published_at,
              COALESCE(SUM(pm.impressions), 0) as impressions,
              COALESCE(SUM(pm.clicks), 0) as clicks,
              COALESCE(SUM(pm.leads), 0) as leads,
              COALESCE(SUM(pm.spend), 0) as spend,
              CASE WHEN SUM(pm.impressions) > 0 THEN ROUND((SUM(pm.clicks)::numeric / SUM(pm.impressions)) * 100, 4) ELSE 0 END as ctr,
              CASE WHEN SUM(pm.leads) > 0 THEN ROUND(SUM(pm.spend) / SUM(pm.leads), 2) ELSE 0 END as cpl
       FROM facebook_campaigns fc
       LEFT JOIN performance_metrics pm ON pm.campaign_id = fc.id
       WHERE fc.user_id = $1
       GROUP BY fc.id, fc.campaign_name, fc.status, fc.daily_budget, fc.published_at
       ORDER BY fc.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/metrics/by-ad
router.get('/by-ad', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT ga.id, ga.headline, ga.status, ga.created_at,
              COALESCE(SUM(pm.impressions), 0) as impressions,
              COALESCE(SUM(pm.clicks), 0) as clicks,
              COALESCE(SUM(pm.leads), 0) as leads,
              COALESCE(SUM(pm.spend), 0) as spend
       FROM generated_ads ga
       LEFT JOIN performance_metrics pm ON pm.generated_ad_id = ga.id
       WHERE ga.user_id = $1
       GROUP BY ga.id ORDER BY ga.created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
