const axios = require('axios');
const { decrypt } = require('../config/encryption');

// ── Twilio ────────────────────────────────────────────────────────────────────
async function sendViaTwilio(accountSid, authToken, from, to, body) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const response = await axios.post(
    url,
    new URLSearchParams({ From: from, To: to, Body: body }).toString(),
    {
      auth: { username: accountSid, password: authToken },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }
  );
  return response.data;
}

// ── TextGrid ──────────────────────────────────────────────────────────────────
// Docs: https://textgrid.com/docs
// Auth: Basic auth — username = Account SID, password = Auth Token (same pattern as Twilio)
// From number stored in account_name
async function sendViaTextGrid(accountSid, authToken, from, to, body) {
  const url = `https://api.textgrid.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const response = await axios.post(
    url,
    new URLSearchParams({ From: from, To: to, Body: body }).toString(),
    {
      auth: { username: accountSid, password: authToken },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }
  );
  return response.data;
}

// ── Shared helpers ────────────────────────────────────────────────────────────
function buildStormMessage(event, serviceArea) {
  const hailInfo = event.hail_size_inches ? ` Hail: ${event.hail_size_inches}"` : '';
  return `STORM ALERT - ${event.severity?.toUpperCase()} ${event.event_type.toUpperCase()} in ${serviceArea.name}.${hailInfo} Generate ads now: ${process.env.FRONTEND_URL}/dashboard/storms/${event.id}`;
}

async function dispatchSMS(account, to, body) {
  const apiKey    = decrypt(account.encrypted_api_key);
  const apiSecret = account.encrypted_api_secret ? decrypt(account.encrypted_api_secret) : '';
  const from      = account.account_name; // phone number for both providers

  if (account.provider === 'textgrid') {
    return sendViaTextGrid(apiKey, apiSecret, from, to, body);
  }
  return sendViaTwilio(apiKey, apiSecret, from, to, body);
}

// ── Public API ────────────────────────────────────────────────────────────────
async function sendStormAlert(user, event, serviceArea, smsAccount) {
  if (!user.phone) return;
  return dispatchSMS(smsAccount, user.phone, buildStormMessage(event, serviceArea));
}

async function sendTestSMS(user, smsAccount) {
  if (!user.phone) throw new Error('No phone number on file');
  return dispatchSMS(
    smsAccount,
    user.phone,
    'StormDetectAI: Your SMS notifications are set up successfully!'
  );
}

module.exports = { sendStormAlert, sendTestSMS };
