const cron = require('node-cron');
const { syncCampaignMetrics } = require('./notificationJob');

// One sync pass. Safe to call from the cron schedule or an HTTP trigger.
async function runMetricsSync() {
  return syncCampaignMetrics();
}

function startMetricsSyncJob() {
  console.log('Metrics sync job scheduled (every hour)');

  cron.schedule('0 * * * *', async () => {
    try {
      await runMetricsSync();
    } catch (err) {
      console.error('Metrics sync job error:', err);
    }
  });
}

module.exports = { startMetricsSyncJob, runMetricsSync };
