const axios = require('axios');
const db = require('../config/database');
const redis = require('../config/redis');
const { logger } = require('../middleware/errorHandler');

const NWS_BASE_URL = 'https://api.weather.gov';
const NWS_USER_AGENT = 'StormDetectAI/1.0 (contact@stormdetectai.com)';

// Severity mapping based on hail size
function getHailSeverity(sizeInches) {
  if (sizeInches >= 2.0) return 'extreme';
  if (sizeInches >= 1.0) return 'severe';
  if (sizeInches >= 0.75) return 'moderate';
  return 'minor';
}

// Parse hail size from NWS description
function parseHailSize(description) {
  const match = description.match(/(\d+\.?\d*)\s*inch/i);
  if (match) return parseFloat(match[1]);

  // Named sizes
  if (/quarter/i.test(description)) return 1.0;
  if (/golf ball/i.test(description)) return 1.75;
  if (/baseball/i.test(description)) return 2.75;
  if (/tennis ball/i.test(description)) return 2.5;
  if (/grapefruit/i.test(description)) return 4.0;
  if (/penny/i.test(description)) return 0.75;
  if (/nickel/i.test(description)) return 0.88;
  if (/dime/i.test(description)) return 0.72;

  return 0.75; // default minimum hail
}

// Parse wind speed from NWS description
function parseWindSpeed(description) {
  const match = description.match(/(\d+)\s*(mph|knots?)/i);
  if (!match) return null;
  const speed = parseInt(match[1]);
  return match[2].toLowerCase().includes('knot') ? Math.round(speed * 1.15) : speed;
}

// Fetch NWS alerts for a state
async function fetchNWSAlerts(stateCode) {
  const cacheKey = `nws:alerts:${stateCode}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  const response = await axios.get(`${NWS_BASE_URL}/alerts/active`, {
    params: {
      area: stateCode,
      event: 'Severe Thunderstorm Warning,Tornado Warning,Flash Flood Warning,Winter Storm Warning',
      status: 'actual',
    },
    headers: { 'User-Agent': NWS_USER_AGENT },
    timeout: 10000,
  });

  const alerts = response.data?.features || [];
  await redis.set(cacheKey, JSON.stringify(alerts), 300); // 5 min cache
  return alerts;
}

// Fetch severe weather reports (hail specifically)
async function fetchHailReports(stateCode) {
  const cacheKey = `nws:hail:${stateCode}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  const response = await axios.get(`${NWS_BASE_URL}/alerts/active`, {
    params: {
      area: stateCode,
      event: 'Severe Thunderstorm Warning',
      status: 'actual',
    },
    headers: { 'User-Agent': NWS_USER_AGENT },
    timeout: 10000,
  });

  const alerts = response.data?.features || [];
  const hailAlerts = alerts.filter((a) => {
    const desc = (a.properties?.description || '').toLowerCase();
    const headline = (a.properties?.headline || '').toLowerCase();
    return desc.includes('hail') || headline.includes('hail');
  });

  await redis.set(cacheKey, JSON.stringify(hailAlerts), 300);
  return hailAlerts;
}

// Check if an NWS alert affects a service area
function alertAffectsServiceArea(alert, serviceArea) {
  const props = alert.properties;

  // Check by state
  if (serviceArea.state_code) {
    const areaDesc = props.areaDesc || '';
    if (!areaDesc.toLowerCase().includes(serviceArea.state_code.toLowerCase())) {
      // Try to check by affected zones
      const affectedZones = props.affectedZones || [];
      const stateMatch = affectedZones.some((z) => z.includes(serviceArea.state_code));
      if (!stateMatch) return false;
    }
  }

  // Check by zip codes if available
  if (serviceArea.zip_codes && serviceArea.zip_codes.length > 0) {
    const desc = props.description || '';
    return serviceArea.zip_codes.some((zip) => desc.includes(zip));
  }

  // Check by cities
  if (serviceArea.cities && serviceArea.cities.length > 0) {
    const desc = (props.description || '').toLowerCase();
    const areaDesc = (props.areaDesc || '').toLowerCase();
    return serviceArea.cities.some(
      (city) => desc.includes(city.toLowerCase()) || areaDesc.includes(city.toLowerCase())
    );
  }

  // If no specific filter, match by state
  return true;
}

// Process a single NWS alert and store as storm event
async function processAlert(alert, user, serviceArea) {
  const props = alert.properties;
  const nwsEventId = props.id;

  // Check if already stored
  const { rows: existing } = await db.query(
    'SELECT id FROM storm_events WHERE nws_event_id = $1 AND user_id = $2',
    [nwsEventId, user.id]
  );
  if (existing.length > 0) return null;

  const description = props.description || '';
  const event = props.event || '';

  let eventType = 'wind';
  let hailSize = null;
  let windSpeed = null;
  let severity = 'moderate';

  if (description.toLowerCase().includes('hail') || event.toLowerCase().includes('hail')) {
    eventType = 'hail';
    hailSize = parseHailSize(description);
    severity = getHailSeverity(hailSize);
  } else if (event.toLowerCase().includes('tornado')) {
    eventType = 'tornado';
    severity = 'extreme';
  } else if (event.toLowerCase().includes('flood')) {
    eventType = 'flood';
    severity = 'severe';
  } else if (event.toLowerCase().includes('winter') || event.toLowerCase().includes('snow')) {
    eventType = 'snow';
    severity = 'moderate';
  }

  windSpeed = parseWindSpeed(description);

  const geometry = alert.geometry;
  let lat = null, lng = null;
  if (geometry && geometry.type === 'Point') {
    [lng, lat] = geometry.coordinates;
  } else if (geometry && geometry.type === 'Polygon') {
    const coords = geometry.coordinates[0];
    lat = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
    lng = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
  }

  const { rows } = await db.query(
    `INSERT INTO storm_events
       (user_id, service_area_id, event_type, severity, hail_size_inches, wind_speed_mph,
        location_name, state_code, lat, lng, nws_event_id, nws_alert_url,
        event_start, event_end, raw_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING *`,
    [
      user.id,
      serviceArea.id,
      eventType,
      severity,
      hailSize,
      windSpeed,
      props.areaDesc,
      serviceArea.state_code,
      lat,
      lng,
      nwsEventId,
      props['@id'],
      props.onset || props.effective || new Date().toISOString(),
      props.expires,
      JSON.stringify(props),
    ]
  );

  return rows[0];
}

// Main detection function — runs for all active users
async function detectStormsForAllUsers() {
  logger.info ? logger.info('Starting storm detection cycle') : console.log('Starting storm detection cycle');

  const { rows: users } = await db.query(
    `SELECT u.id, u.email, u.company_name, u.notification_email, u.notification_sms
     FROM users u
     WHERE u.subscription_status IN ('active', 'trial')`
  );

  const newEvents = [];

  for (const user of users) {
    const { rows: serviceAreas } = await db.query(
      'SELECT * FROM service_areas WHERE user_id = $1 AND is_active = TRUE',
      [user.id]
    );

    const processedStates = new Set();

    for (const area of serviceAreas) {
      if (!area.state_code) continue;

      let alerts = [];
      try {
        if (!processedStates.has(area.state_code)) {
          alerts = await fetchHailReports(area.state_code);
          processedStates.add(area.state_code);
        }
      } catch (err) {
        console.error(`NWS fetch error for ${area.state_code}:`, err.message);
        continue;
      }

      for (const alert of alerts) {
        if (!alertAffectsServiceArea(alert, area)) continue;

        const event = await processAlert(alert, user, area);
        if (event) {
          newEvents.push({ event, user, serviceArea: area });
        }
      }
    }
  }

  console.log(`Storm detection complete. Found ${newEvents.length} new events.`);
  return newEvents;
}

// Fetch NWS observations for a specific point (lat/lng)
async function fetchPointObservations(lat, lng) {
  const pointResponse = await axios.get(`${NWS_BASE_URL}/points/${lat},${lng}`, {
    headers: { 'User-Agent': NWS_USER_AGENT },
    timeout: 10000,
  });

  const { gridId, gridX, gridY } = pointResponse.data.properties;
  const forecastResponse = await axios.get(
    `${NWS_BASE_URL}/gridpoints/${gridId}/${gridX},${gridY}/forecast`,
    { headers: { 'User-Agent': NWS_USER_AGENT }, timeout: 10000 }
  );

  return forecastResponse.data.properties?.periods || [];
}

module.exports = {
  detectStormsForAllUsers,
  fetchNWSAlerts,
  fetchHailReports,
  alertAffectsServiceArea,
  processAlert,
  fetchPointObservations,
};
