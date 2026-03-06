const axios = require('axios');
const { decrypt } = require('../config/encryption');

async function sendSMS(accountSid, authToken, from, to, body) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

  const params = new URLSearchParams({ From: from, To: to, Body: body });

  const response = await axios.post(url, params.toString(), {
    auth: { username: accountSid, password: authToken },
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  return response.data;
}

async function sendStormAlert(user, event, serviceArea, twilioAccount) {
  if (!user.phone) return;

  const accountSid = decrypt(twilioAccount.encrypted_api_key);
  const authToken = decrypt(twilioAccount.encrypted_api_secret);
  const fromNumber = twilioAccount.account_name; // Twilio number stored in account_name

  const hailInfo = event.hail_size_inches ? ` Hail: ${event.hail_size_inches}"` : '';
  const message = `STORM ALERT - ${event.severity?.toUpperCase()} ${event.event_type.toUpperCase()} in ${serviceArea.name}.${hailInfo} Generate ads now: ${process.env.FRONTEND_URL}/dashboard/storms/${event.id}`;

  return sendSMS(accountSid, authToken, fromNumber, user.phone, message);
}

async function sendTestSMS(user, twilioAccount) {
  if (!user.phone) throw new Error('No phone number on file');

  const accountSid = decrypt(twilioAccount.encrypted_api_key);
  const authToken = decrypt(twilioAccount.encrypted_api_secret);
  const fromNumber = twilioAccount.account_name;

  return sendSMS(
    accountSid,
    authToken,
    fromNumber,
    user.phone,
    'StormDetectAI: Your SMS notifications are set up successfully!'
  );
}

module.exports = { sendStormAlert, sendTestSMS };
