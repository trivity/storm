const cron = require('node-cron');
const { detectStormsForAllUsers } = require('../services/weatherService');
const { sendStormNotifications } = require('./notificationJob');

let isRunning = false;

// One detection pass. Safe to call from the cron schedule or an HTTP trigger.
async function runStormDetection() {
  if (isRunning) {
    console.log('Storm detection already running, skipping...');
    return { skipped: true, newEvents: 0 };
  }

  isRunning = true;
  try {
    const newEvents = await detectStormsForAllUsers();
    if (newEvents.length > 0) {
      await sendStormNotifications(newEvents);
    }
    return { skipped: false, newEvents: newEvents.length };
  } finally {
    isRunning = false;
  }
}

// Run every 15 minutes
function startStormDetectionJob() {
  console.log('Storm detection job scheduled (every 15 minutes)');

  cron.schedule('*/15 * * * *', async () => {
    try {
      await runStormDetection();
    } catch (err) {
      console.error('Storm detection job error:', err);
    }
  });
}

module.exports = { startStormDetectionJob, runStormDetection };
