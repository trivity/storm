// Long-running entry point (local dev, Docker). Serverless deploys import
// src/app.js directly and never run this file — see api/index.js.
const app = require('./app');
const { startStormDetectionJob } = require('./jobs/stormDetectionJob');
const { startMetricsSyncJob } = require('./jobs/metricsSync');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`StormDetectAI API running on port ${PORT}`);

  // Start background jobs
  if (process.env.NODE_ENV !== 'test') {
    startStormDetectionJob();
    startMetricsSyncJob();
  }
});

module.exports = app;
