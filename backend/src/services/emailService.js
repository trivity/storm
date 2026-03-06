const axios = require('axios');
const { decrypt } = require('../config/encryption');

const RESEND_API_URL = 'https://api.resend.com/emails';
const PLATFORM_FROM = process.env.PLATFORM_EMAIL_FROM || 'alerts@stormdetectai.com';
const PLATFORM_RESEND_KEY = process.env.RESEND_API_KEY;

function formatHailSize(inches) {
  if (!inches) return 'unknown size';
  const names = { 0.72: 'dime-size', 0.75: 'penny-size', 0.88: 'nickel-size', 1.0: 'quarter-size', 1.75: 'golf ball-size', 2.5: 'tennis ball-size', 2.75: 'baseball-size' };
  const closest = Object.keys(names).reduce((a, b) => Math.abs(b - inches) < Math.abs(a - inches) ? b : a);
  return Math.abs(closest - inches) < 0.1 ? names[closest] : `${inches}-inch`;
}

function buildStormAlertHtml(user, event, serviceArea) {
  const hailInfo = event.event_type === 'hail' && event.hail_size_inches
    ? `<p><strong>Hail Size:</strong> ${formatHailSize(event.hail_size_inches)} (${event.hail_size_inches}")</p>`
    : '';
  const windInfo = event.wind_speed_mph ? `<p><strong>Wind Speed:</strong> ${event.wind_speed_mph} mph</p>` : '';

  return `
<!DOCTYPE html>
<html>
<head><style>
  body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f5f5f5; }
  .container { background: white; border-radius: 8px; overflow: hidden; margin: 20px auto; }
  .header { background: #DC2626; color: white; padding: 24px; text-align: center; }
  .header h1 { margin: 0; font-size: 24px; }
  .content { padding: 24px; }
  .alert-box { background: #FEF2F2; border-left: 4px solid #DC2626; padding: 16px; margin: 16px 0; border-radius: 4px; }
  .details { background: #F9FAFB; padding: 16px; border-radius: 8px; margin: 16px 0; }
  .badge { display: inline-block; background: #DC2626; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase; }
  .cta-button { display: block; background: #2563EB; color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; text-align: center; margin: 24px 0; font-weight: bold; font-size: 16px; }
  .footer { text-align: center; padding: 16px; color: #6B7280; font-size: 12px; border-top: 1px solid #E5E7EB; }
</style></head>
<body>
  <div class="container">
    <div class="header">
      <h1>⚡ Storm Alert — ${serviceArea.name}</h1>
    </div>
    <div class="content">
      <p>Hello ${user.first_name || user.company_name},</p>
      <div class="alert-box">
        <span class="badge">${event.severity || 'severe'} ${event.event_type}</span>
        <p style="margin:8px 0 0"><strong>${event.location_name || serviceArea.name}</strong></p>
      </div>
      <div class="details">
        <p><strong>Event Type:</strong> ${event.event_type.charAt(0).toUpperCase() + event.event_type.slice(1)}</p>
        <p><strong>Location:</strong> ${event.location_name || serviceArea.name}</p>
        <p><strong>Time:</strong> ${new Date(event.event_start).toLocaleString()}</p>
        ${hailInfo}
        ${windInfo}
        <p><strong>Service Area:</strong> ${serviceArea.name}</p>
      </div>
      <p>This is a great opportunity to reach potential customers in the affected area. Generate a targeted ad now to connect with homeowners who may need roof repair or storm damage restoration services.</p>
      <a href="${process.env.FRONTEND_URL}/dashboard/storms/${event.id}" class="cta-button">
        View Storm & Generate Ad
      </a>
    </div>
    <div class="footer">
      <p>StormDetectAI — ${user.company_name}</p>
      <p><a href="${process.env.FRONTEND_URL}/settings/notifications">Manage notification settings</a></p>
    </div>
  </div>
</body>
</html>`;
}

async function sendEmail(apiKey, from, to, subject, html) {
  const response = await axios.post(
    RESEND_API_URL,
    { from, to, subject, html },
    { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' } }
  );
  return response.data;
}

// Send with user's own Resend API key
async function sendStormAlert(user, event, serviceArea, resendAccount) {
  const apiKey = decrypt(resendAccount.encrypted_api_key);
  const html = buildStormAlertHtml(user, event, serviceArea);
  const subject = `⚡ ${event.severity?.toUpperCase()} ${event.event_type.toUpperCase()} Alert — ${serviceArea.name}`;
  return sendEmail(apiKey, PLATFORM_FROM, user.email, subject, html);
}

// Send with platform Resend key (fallback)
async function sendStormAlertPlatform(user, event, serviceArea) {
  if (!PLATFORM_RESEND_KEY) return;
  const html = buildStormAlertHtml(user, event, serviceArea);
  const subject = `⚡ Storm Alert — ${serviceArea.name}`;
  return sendEmail(PLATFORM_RESEND_KEY, PLATFORM_FROM, user.email, subject, html);
}

async function sendWelcomeEmail(user) {
  if (!PLATFORM_RESEND_KEY) return;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h1 style="color: #2563EB;">Welcome to StormDetectAI, ${user.first_name || user.company_name}!</h1>
  <p>Your 14-day free trial has started. Here's how to get set up:</p>
  <ol>
    <li><strong>Add your service areas</strong> — Define the ZIP codes or cities you monitor</li>
    <li><strong>Connect your API keys</strong> — Add Meta, Twilio, or Resend for full functionality</li>
    <li><strong>Wait for the first storm</strong> — We'll notify you immediately and generate targeted ads</li>
  </ol>
  <a href="${process.env.FRONTEND_URL}/onboarding" style="background:#2563EB;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;margin:16px 0;">
    Complete Onboarding
  </a>
  <p style="color:#6B7280;font-size:12px;">StormDetectAI &mdash; Storm Detection &amp; Ad Automation</p>
</body>
</html>`;

  return sendEmail(PLATFORM_RESEND_KEY, PLATFORM_FROM, user.email, 'Welcome to StormDetectAI!', html);
}

module.exports = { sendStormAlert, sendStormAlertPlatform, sendWelcomeEmail };
