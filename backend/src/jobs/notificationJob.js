const db = require('../config/database');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

async function sendStormNotifications(newEvents) {
  for (const { event, user, serviceArea } of newEvents) {
    try {
      if (user.notification_email) {
        const { rows: accounts } = await db.query(
          "SELECT * FROM connected_accounts WHERE user_id = $1 AND provider = 'resend' AND is_active = TRUE",
          [user.id]
        );
        if (accounts.length > 0) {
          await emailService.sendStormAlert(user, event, serviceArea, accounts[0]);
        } else {
          // Use platform email as fallback
          await emailService.sendStormAlertPlatform(user, event, serviceArea);
        }
      }

      if (user.notification_sms) {
        // Support Twilio and TextGrid — use whichever the user has connected (Twilio takes priority)
        const { rows: smsAccounts } = await db.query(
          "SELECT * FROM connected_accounts WHERE user_id = $1 AND provider IN ('twilio', 'textgrid') AND is_active = TRUE ORDER BY CASE provider WHEN 'twilio' THEN 1 WHEN 'textgrid' THEN 2 END LIMIT 1",
          [user.id]
        );
        if (smsAccounts.length > 0 && user.phone) {
          await smsService.sendStormAlert(user, event, serviceArea, smsAccounts[0]);
        }
      }

      // Mark notification as sent
      await db.query(
        'UPDATE storm_events SET notification_sent = TRUE, notification_sent_at = NOW() WHERE id = $1',
        [event.id]
      );
    } catch (err) {
      console.error(`Notification error for event ${event.id}:`, err.message);
    }
  }
}

// Metrics sync job (runs hourly)
async function syncCampaignMetrics() {
  const facebookService = require('../services/facebookService');

  const { rows: campaigns } = await db.query(
    `SELECT fc.*, ca.access_token
     FROM facebook_campaigns fc
     JOIN connected_accounts ca ON ca.user_id = fc.user_id AND ca.provider = 'meta'
     WHERE fc.status = 'active' AND ca.is_active = TRUE`
  );

  for (const campaign of campaigns) {
    try {
      await facebookService.syncCampaignMetrics(campaign);
    } catch (err) {
      console.error(`Metrics sync error for campaign ${campaign.id}:`, err.message);
    }
  }
}

module.exports = { sendStormNotifications, syncCampaignMetrics };
