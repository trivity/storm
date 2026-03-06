const cron = require('node-cron');
const { detectStormsForAllUsers } = require('../services/weatherService');
const { sendStormNotifications } = require('./notificationJob');

let isRunning = false;

// Run every 15 minutes
function startStormDetectionJob() {
  console.log('Storm detection job scheduled (every 15 minutes)');

  cron.schedule('*/15 * * * *', async () => {
    if (isRunning) {
      console.log('Storm detection already running, skipping...');
      return;
    }

    isRunning = true;
    try {
      const newEvents = await detectStormsForAllUsers();
      if (newEvents.length > 0) {
        await sendStormNotifications(newEvents);
      }
    } catch (err) {
      console.error('Storm detection job error:', err);
    } finally {
      isRunning = false;
    }
  });
}

module.exports = { startStormDetectionJob };
