const Anthropic = require('@anthropic-ai/sdk');
const db = require('../config/database');
const { decrypt } = require('../config/encryption');

async function getAnthropicClient(userId) {
  // Prefer user's own key if connected
  const { rows } = await db.query(
    "SELECT encrypted_api_key FROM connected_accounts WHERE user_id = $1 AND provider = 'anthropic' AND is_active = TRUE LIMIT 1",
    [userId]
  );
  if (rows.length > 0 && rows[0].encrypted_api_key) {
    return new Anthropic({ apiKey: decrypt(rows[0].encrypted_api_key) });
  }
  // Fall back to platform key
  const { rows: settingRows } = await db.query(
    "SELECT value FROM platform_settings WHERE key = 'claude_api_key' LIMIT 1"
  );
  const platformKey = settingRows.length > 0 ? decrypt(settingRows[0].value) : process.env.CLAUDE_API_KEY;
  return new Anthropic({ apiKey: platformKey });
}

const CALL_TO_ACTIONS = [
  'LEARN_MORE',
  'GET_QUOTE',
  'CONTACT_US',
  'SIGN_UP',
  'BOOK_NOW',
];

function buildStormContext(event, serviceArea, company) {
  const hailInfo = event.hail_size_inches
    ? `Hail size: ${event.hail_size_inches} inches (${getSizeName(event.hail_size_inches)})`
    : '';
  const windInfo = event.wind_speed_mph ? `Wind speed: ${event.wind_speed_mph} mph` : '';
  const location = event.location_name || serviceArea.name;

  return `
Storm Event Details:
- Type: ${event.event_type} storm
- Severity: ${event.severity}
- Location: ${location}, ${event.state_code}
- Service Area: ${serviceArea.name}
${hailInfo ? `- ${hailInfo}` : ''}
${windInfo ? `- ${windInfo}` : ''}
- Date/Time: ${new Date(event.event_start).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}

Company: ${company}
Industry: Roofing / Storm Damage Restoration
`.trim();
}

function getSizeName(inches) {
  if (inches >= 2.75) return 'baseball-size';
  if (inches >= 1.75) return 'golf ball-size';
  if (inches >= 1.0) return 'quarter-size';
  if (inches >= 0.88) return 'nickel-size';
  if (inches >= 0.75) return 'penny-size';
  return 'small';
}

async function generateAdCopy(event, serviceArea, user, options = {}) {
  const { numVariants = 3, tone = 'urgent', callToAction = 'LEARN_MORE' } = options;

  const client = await getAnthropicClient(user.id);
  const stormContext = buildStormContext(event, serviceArea, user.company_name);

  const prompt = `You are an expert digital advertising copywriter specializing in storm damage restoration and roofing services.

${stormContext}

Generate ${numVariants} Facebook ad variants for a roofing/restoration company targeting homeowners in the storm-affected area.

Each variant should:
1. Create urgency without being alarmist
2. Build trust and credibility
3. Offer clear value (free inspection, fast response, local expertise)
4. Include a specific mention of the storm event
5. Be compliant with Facebook ad policies
6. Use ${tone} tone

For each variant provide:
- headline: 40 chars max, attention-grabbing
- primary_text: 125 chars max for preview, up to 500 for full
- description: 30 chars max, reinforces the offer
- call_to_action: one of ${CALL_TO_ACTIONS.join(', ')}

Respond ONLY with valid JSON in this exact format:
{
  "variants": [
    {
      "headline": "string",
      "primary_text": "string",
      "description": "string",
      "call_to_action": "string",
      "key_message": "string"
    }
  ],
  "target_audience": {
    "age_min": 25,
    "age_max": 65,
    "interests": ["homeowners", "home improvement", "roofing"],
    "behaviors": ["homeowner"],
    "locations": ["${serviceArea.name}"],
    "radius_miles": ${serviceArea.radius_miles || 25}
  },
  "ad_notes": "string"
}`;

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2000,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = response.content[0].text;
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to parse ad generation response');
  }

  return JSON.parse(jsonMatch[0]);
}

async function generateAndSaveAd(stormEventId, userId, options = {}) {
  const { rows: eventRows } = await db.query(
    'SELECT * FROM storm_events WHERE id = $1 AND user_id = $2',
    [stormEventId, userId]
  );

  if (eventRows.length === 0) {
    throw Object.assign(new Error('Storm event not found'), { status: 404 });
  }

  const event = eventRows[0];

  const { rows: userRows } = await db.query(
    'SELECT * FROM users WHERE id = $1',
    [userId]
  );
  const user = userRows[0];

  const { rows: areaRows } = await db.query(
    'SELECT * FROM service_areas WHERE id = $1',
    [event.service_area_id]
  );
  const serviceArea = areaRows[0] || { name: event.location_name, radius_miles: 25 };

  const generated = await generateAdCopy(event, serviceArea, user, options);

  const primaryVariant = generated.variants[0];

  const { rows } = await db.query(
    `INSERT INTO generated_ads
       (user_id, storm_event_id, service_area_id, headline, primary_text, description,
        call_to_action, ad_variants, target_audience, status, ai_model)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', $10)
     RETURNING *`,
    [
      userId,
      stormEventId,
      event.service_area_id,
      primaryVariant.headline,
      primaryVariant.primary_text,
      primaryVariant.description,
      primaryVariant.call_to_action || options.callToAction || 'LEARN_MORE',
      JSON.stringify(generated.variants),
      JSON.stringify(generated.target_audience),
      'claude-opus-4-6',
    ]
  );

  // Mark storm event as having an ad generated
  await db.query(
    'UPDATE storm_events SET ad_generated = TRUE WHERE id = $1',
    [stormEventId]
  );

  return rows[0];
}

// Regenerate ad with different options
async function regenerateAd(adId, userId, options = {}) {
  const { rows: adRows } = await db.query(
    'SELECT * FROM generated_ads WHERE id = $1 AND user_id = $2',
    [adId, userId]
  );

  if (adRows.length === 0) {
    throw Object.assign(new Error('Ad not found'), { status: 404 });
  }

  const ad = adRows[0];
  if (!ad.storm_event_id) {
    throw Object.assign(new Error('No storm event associated with this ad'), { status: 400 });
  }

  return generateAndSaveAd(ad.storm_event_id, userId, options);
}

module.exports = { generateAndSaveAd, regenerateAd, generateAdCopy };
