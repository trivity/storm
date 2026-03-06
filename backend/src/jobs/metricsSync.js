const cron = require('node-cron');
const { syncCampaignMetrics } = require('./notificationJob');

function startMetricsSyncJob() {
  console.log('Metrics sync job scheduled (every hour)');

  cron.schedule('0 * * * *', async () => {
    try {
      await syncCampaignMetrics();
    } catch (err) {
      console.error('Metrics sync job error:', err);
    }
  });
}

module.exports = { startMetricsSyncJob };
