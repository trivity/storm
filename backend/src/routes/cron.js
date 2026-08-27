const crypto = require('crypto');
const express = require('express');
const { runStormDetection } = require('../jobs/stormDetectionJob');
const { runMetricsSync } = require('../jobs/metricsSync');

const router = express.Router();

// On Vercel the in-process node-cron schedules never fire — serverless functions
// only live for the length of a request. Vercel Cron calls these endpoints on the
// schedule declared in vercel.json instead.
function authorizeCron(req, res, next) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return res.status(503).json({ error: 'CRON_SECRET is not configured' });
  }

  const header = req.get('authorization') || '';
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
}

// POST|GET /api/cron/storm-detection — Vercel Cron issues GET
router.all('/storm-detection', authorizeCron, async (req, res, next) => {
  try {
    const result = await runStormDetection();
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

// POST|GET /api/cron/metrics-sync
router.all('/metrics-sync', authorizeCron, async (req, res, next) => {
  try {
    await runMetricsSync();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
