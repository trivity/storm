const AWS = require('aws-sdk');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1',
});

const S3_BUCKET = process.env.S3_BUCKET_NAME;

function buildMapHtml(event, serviceArea) {
  const lat = event.lat || serviceArea.center_lat || 39.5;
  const lng = event.lng || serviceArea.center_lng || -98.35;
  const hailText = event.hail_size_inches ? `${event.hail_size_inches}" Hail` : event.event_type.toUpperCase();
  const location = event.location_name || serviceArea.name;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: 1200px; height: 628px; font-family: 'Arial', sans-serif; background: #1a1a2e; position: relative; overflow: hidden; }
  .bg { position: absolute; inset: 0; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); }
  .storm-overlay { position: absolute; inset: 0; background: radial-gradient(ellipse at center, rgba(220,38,38,0.15) 0%, transparent 70%); }
  .content { position: relative; z-index: 10; display: flex; flex-direction: column; height: 100%; }
  .header { padding: 32px 48px 0; }
  .alert-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(220,38,38,0.9); color: white; padding: 8px 20px; border-radius: 100px; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; }
  .badge-dot { width: 8px; height: 8px; background: white; border-radius: 50%; animation: pulse 1s infinite; }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
  .main { flex: 1; display: flex; align-items: center; padding: 0 48px; gap: 48px; }
  .storm-info { flex: 1; }
  .storm-type { font-size: 72px; font-weight: 900; color: white; line-height: 1; text-transform: uppercase; letter-spacing: -2px; text-shadow: 0 4px 32px rgba(220,38,38,0.5); }
  .storm-type span { color: #EF4444; }
  .storm-detail { font-size: 28px; color: rgba(255,255,255,0.8); margin-top: 8px; font-weight: 300; }
  .stats { display: flex; gap: 32px; margin-top: 32px; }
  .stat { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 16px 24px; text-align: center; }
  .stat-value { font-size: 36px; font-weight: 800; color: white; }
  .stat-label { font-size: 11px; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; }
  .map-visual { width: 380px; height: 380px; border-radius: 24px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden; }
  .map-circle { width: 240px; height: 240px; border: 3px solid rgba(239,68,68,0.6); border-radius: 50%; position: absolute; animation: expand 2s ease-out infinite; }
  .map-circle-2 { width: 160px; height: 160px; border: 2px solid rgba(239,68,68,0.4); border-radius: 50%; position: absolute; }
  .map-pin { width: 24px; height: 24px; background: #EF4444; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 20px rgba(239,68,68,0.8); position: relative; z-index: 1; }
  @keyframes expand { 0%{transform:scale(0.5);opacity:1} 100%{transform:scale(1.5);opacity:0} }
  .footer { padding: 24px 48px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.08); }
  .location { color: rgba(255,255,255,0.6); font-size: 15px; }
  .location strong { color: white; }
  .brand { color: rgba(255,255,255,0.4); font-size: 13px; }
</style>
</head>
<body>
  <div class="bg"></div>
  <div class="storm-overlay"></div>
  <div class="content">
    <div class="header">
      <div class="alert-badge">
        <div class="badge-dot"></div>
        Live Storm Alert
      </div>
    </div>
    <div class="main">
      <div class="storm-info">
        <div class="storm-type">${event.event_type === 'hail' ? 'Hail <span>Storm</span>' : event.event_type.charAt(0).toUpperCase() + event.event_type.slice(1)}</div>
        <div class="storm-detail">${event.severity?.charAt(0).toUpperCase() + event.severity?.slice(1) || 'Severe'} Weather Event</div>
        <div class="stats">
          ${event.hail_size_inches ? `<div class="stat"><div class="stat-value">${event.hail_size_inches}"</div><div class="stat-label">Hail Size</div></div>` : ''}
          ${event.wind_speed_mph ? `<div class="stat"><div class="stat-value">${event.wind_speed_mph}</div><div class="stat-label">MPH Winds</div></div>` : ''}
          <div class="stat"><div class="stat-value">${serviceArea.radius_miles || 25}mi</div><div class="stat-label">Affected Area</div></div>
        </div>
      </div>
      <div class="map-visual">
        <div class="map-circle"></div>
        <div class="map-circle-2"></div>
        <div class="map-pin"></div>
      </div>
    </div>
    <div class="footer">
      <div class="location"><strong>${location}</strong></div>
      <div class="brand">StormDetectAI</div>
    </div>
  </div>
</body>
</html>`;
}

// Required lazily: puppeteer bundles/needs a Chrome binary, which is unavailable
// on serverless platforms. Keeping it out of the module's import graph means the
// rest of the API still boots there and only this endpoint reports the problem.
function loadPuppeteer() {
  try {
    return require('puppeteer');
  } catch (err) {
    const e = new Error(
      'Storm image generation needs Chrome, which is not available in this deployment. ' +
      'Run the API on a host with Chrome (the provided Dockerfile installs it).'
    );
    e.status = 501;
    throw e;
  }
}

async function captureAdImage(event, serviceArea) {
  const puppeteer = loadPuppeteer();
  let browser;
  try {
    browser = await puppeteer.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      headless: 'new',
      ...(process.env.PUPPETEER_EXECUTABLE_PATH
        ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH }
        : {}),
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 628, deviceScaleFactor: 1 });

    const html = buildMapHtml(event, serviceArea);
    await page.setContent(html, { waitUntil: 'networkidle0' });

    // Wait for animations
    await new Promise((r) => setTimeout(r, 1000));

    const buffer = await page.screenshot({ type: 'png' });
    return buffer;
  } finally {
    if (browser) await browser.close();
  }
}

async function uploadToS3(buffer, filename) {
  if (!S3_BUCKET) {
    throw new Error('S3_BUCKET_NAME not configured');
  }

  const key = `ad-images/${filename}`;

  await s3.putObject({
    Bucket: S3_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: 'image/png',
    ACL: 'public-read',
  }).promise();

  const region = process.env.AWS_REGION || 'us-east-1';
  const url = `https://${S3_BUCKET}.s3.${region}.amazonaws.com/${key}`;

  return { url, key };
}

async function generateAdImage(event, serviceArea) {
  const buffer = await captureAdImage(event, serviceArea);
  const filename = `storm-${event.id}-${uuidv4()}.png`;
  const { url, key } = await uploadToS3(buffer, filename);
  return { imageUrl: url, s3Key: key };
}

module.exports = { generateAdImage, captureAdImage };
