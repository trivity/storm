const axios = require('axios');
const db = require('../config/database');
const { decrypt } = require('../config/encryption');

const FB_API_VERSION = 'v19.0';
const FB_BASE_URL = `https://graph.facebook.com/${FB_API_VERSION}`;

function fbClient(accessToken) {
  return axios.create({
    baseURL: FB_BASE_URL,
    params: { access_token: accessToken },
    timeout: 15000,
  });
}

async function getAccessToken(userId) {
  const { rows } = await db.query(
    "SELECT access_token FROM connected_accounts WHERE user_id = $1 AND provider = 'meta' AND is_active = TRUE",
    [userId]
  );

  if (rows.length === 0) {
    throw Object.assign(new Error('Meta account not connected'), { status: 400 });
  }

  return decrypt(rows[0].access_token);
}

async function getAdAccount(userId) {
  const { rows } = await db.query(
    "SELECT meta_ad_account_id, access_token FROM connected_accounts WHERE user_id = $1 AND provider = 'meta' AND is_active = TRUE",
    [userId]
  );

  if (rows.length === 0 || !rows[0].meta_ad_account_id) {
    throw Object.assign(new Error('Meta ad account not configured'), { status: 400 });
  }

  return {
    adAccountId: rows[0].meta_ad_account_id,
    accessToken: decrypt(rows[0].access_token),
  };
}

// Create a campaign on Facebook
async function createCampaign(userId, adData, campaignOptions) {
  const { adAccountId, accessToken } = await getAdAccount(userId);
  const client = fbClient(accessToken);

  // 1. Create Campaign
  const campaignRes = await client.post(`/act_${adAccountId}/campaigns`, {
    name: campaignOptions.name || `StormDetectAI - ${adData.headline}`,
    objective: campaignOptions.objective || 'LEAD_GENERATION',
    status: 'PAUSED', // Start paused for safety
    special_ad_categories: [],
  });

  const fbCampaignId = campaignRes.data.id;

  // 2. Create Ad Set
  const targeting = adData.target_audience || {};
  const adSetRes = await client.post(`/act_${adAccountId}/adsets`, {
    name: `${campaignOptions.name} - Ad Set`,
    campaign_id: fbCampaignId,
    billing_event: 'IMPRESSIONS',
    optimization_goal: 'LEAD_GENERATION',
    daily_budget: Math.round((campaignOptions.dailyBudget || 10) * 100), // in cents
    bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    targeting: {
      age_min: targeting.age_min || 25,
      age_max: targeting.age_max || 65,
      geo_locations: {
        location_types: ['home'],
        zips: targeting.zip_codes ? targeting.zip_codes.map((z) => ({ key: z, country: 'US' })) : undefined,
        cities: targeting.cities ? targeting.cities.map((c) => ({ key: c })) : undefined,
        custom_locations: targeting.radius_miles ? [
          {
            latitude: targeting.center_lat,
            longitude: targeting.center_lng,
            radius: targeting.radius_miles,
            distance_unit: 'mile',
          },
        ] : undefined,
      },
      interests: targeting.interests ? targeting.interests.map((i) => ({ name: i })) : [{ name: 'Home improvement' }],
    },
    status: 'PAUSED',
  });

  const fbAdSetId = adSetRes.data.id;

  // 3. Create Ad Creative
  const creativeRes = await client.post(`/act_${adAccountId}/adcreatives`, {
    name: `${campaignOptions.name} - Creative`,
    object_story_spec: {
      page_id: campaignOptions.pageId,
      link_data: {
        message: adData.primary_text,
        link: campaignOptions.destinationUrl || process.env.FRONTEND_URL,
        image_url: adData.image_url,
        name: adData.headline,
        description: adData.description,
        call_to_action: {
          type: adData.call_to_action || 'LEARN_MORE',
          value: { link: campaignOptions.destinationUrl || process.env.FRONTEND_URL },
        },
      },
    },
  });

  const fbCreativeId = creativeRes.data.id;

  // 4. Create Ad
  const adRes = await client.post(`/act_${adAccountId}/ads`, {
    name: `${campaignOptions.name} - Ad`,
    adset_id: fbAdSetId,
    creative: { creative_id: fbCreativeId },
    status: 'PAUSED',
  });

  const fbAdId = adRes.data.id;

  return { fbCampaignId, fbAdSetId, fbAdId };
}

// Publish (activate) a campaign
async function activateCampaign(fbCampaignId, fbAdSetId, fbAdId, accessToken) {
  const client = fbClient(accessToken);

  await Promise.all([
    client.post(`/${fbCampaignId}`, { status: 'ACTIVE' }),
    client.post(`/${fbAdSetId}`, { status: 'ACTIVE' }),
    client.post(`/${fbAdId}`, { status: 'ACTIVE' }),
  ]);
}

// Pause a campaign
async function pauseCampaign(fbCampaignId, accessToken) {
  const client = fbClient(accessToken);
  await client.post(`/${fbCampaignId}`, { status: 'PAUSED' });
}

// Resume a campaign
async function resumeCampaign(fbCampaignId, accessToken) {
  const client = fbClient(accessToken);
  await client.post(`/${fbCampaignId}`, { status: 'ACTIVE' });
}

// Sync metrics from Facebook
async function syncCampaignMetrics(campaign) {
  const accessToken = decrypt(campaign.access_token);
  const client = fbClient(accessToken);

  const today = new Date().toISOString().split('T')[0];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const insightsRes = await client.get(`/${campaign.fb_campaign_id}/insights`, {
    params: {
      fields: 'impressions,clicks,spend,reach,frequency,actions',
      time_range: JSON.stringify({ since: thirtyDaysAgo, until: today }),
      time_increment: 1,
    },
  });

  const insights = insightsRes.data.data || [];

  for (const insight of insights) {
    const leads = insight.actions
      ? insight.actions.find((a) => a.action_type === 'lead')?.value || 0
      : 0;

    const impressions = parseInt(insight.impressions || 0);
    const clicks = parseInt(insight.clicks || 0);
    const spend = parseFloat(insight.spend || 0);
    const reach = parseInt(insight.reach || 0);
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const cpc = clicks > 0 ? spend / clicks : 0;
    const cpl = parseInt(leads) > 0 ? spend / parseInt(leads) : 0;

    await db.query(
      `INSERT INTO performance_metrics
         (user_id, campaign_id, generated_ad_id, date, impressions, clicks, leads, spend, reach, frequency, ctr, cpc, cpl)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (campaign_id, date) DO UPDATE SET
         impressions = EXCLUDED.impressions,
         clicks = EXCLUDED.clicks,
         leads = EXCLUDED.leads,
         spend = EXCLUDED.spend,
         reach = EXCLUDED.reach,
         frequency = EXCLUDED.frequency,
         ctr = EXCLUDED.ctr,
         cpc = EXCLUDED.cpc,
         cpl = EXCLUDED.cpl,
         synced_at = NOW()`,
      [
        campaign.user_id,
        campaign.id,
        campaign.generated_ad_id,
        insight.date_start,
        impressions,
        clicks,
        parseInt(leads),
        spend,
        reach,
        parseFloat(insight.frequency || 0),
        ctr,
        cpc,
        cpl,
      ]
    );
  }

  await db.query(
    'UPDATE facebook_campaigns SET last_synced_at = NOW() WHERE id = $1',
    [campaign.id]
  );
}

// Get ad account info
async function getAdAccountInfo(userId) {
  const { adAccountId, accessToken } = await getAdAccount(userId);
  const client = fbClient(accessToken);

  const res = await client.get(`/act_${adAccountId}`, {
    params: { fields: 'name,currency,account_status,spend_cap,balance' },
  });

  return res.data;
}

module.exports = {
  createCampaign,
  activateCampaign,
  pauseCampaign,
  resumeCampaign,
  syncCampaignMetrics,
  getAdAccountInfo,
  getAccessToken,
};
