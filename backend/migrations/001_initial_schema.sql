-- StormDetectAI Database Schema
-- Migration 001: Initial Schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  company_name VARCHAR(255),
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  phone VARCHAR(20),
  subscription_tier VARCHAR(20) DEFAULT 'starter' CHECK (subscription_tier IN ('starter', 'professional', 'enterprise')),
  subscription_status VARCHAR(20) DEFAULT 'active' CHECK (subscription_status IN ('active', 'inactive', 'trial', 'cancelled')),
  trial_ends_at TIMESTAMPTZ,
  email_verified BOOLEAN DEFAULT FALSE,
  email_verification_token VARCHAR(255),
  password_reset_token VARCHAR(255),
  password_reset_expires TIMESTAMPTZ,
  refresh_token VARCHAR(500),
  notification_email BOOLEAN DEFAULT TRUE,
  notification_sms BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- Connected accounts (API keys storage)
CREATE TABLE IF NOT EXISTS connected_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL CHECK (provider IN ('meta', 'twilio', 'resend', 'openweathermap', 'tomorrow_io')),
  account_name VARCHAR(255),
  encrypted_api_key TEXT,
  encrypted_api_secret TEXT,
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  meta_ad_account_id VARCHAR(100),
  meta_page_id VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, provider)
);

CREATE INDEX idx_connected_accounts_user_id ON connected_accounts(user_id);

-- Service areas
CREATE TABLE IF NOT EXISTS service_areas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  zip_codes TEXT[],
  cities TEXT[],
  state_code VARCHAR(2),
  center_lat DECIMAL(10, 7),
  center_lng DECIMAL(10, 7),
  radius_miles INTEGER DEFAULT 25,
  polygon JSONB,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_service_areas_user_id ON service_areas(user_id);
CREATE INDEX idx_service_areas_state ON service_areas(state_code);

-- Storm events
CREATE TABLE IF NOT EXISTS storm_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  service_area_id UUID REFERENCES service_areas(id) ON DELETE SET NULL,
  event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('hail', 'wind', 'tornado', 'flood', 'snow')),
  severity VARCHAR(20) CHECK (severity IN ('minor', 'moderate', 'severe', 'extreme')),
  hail_size_inches DECIMAL(4, 2),
  wind_speed_mph INTEGER,
  location_name VARCHAR(255),
  affected_zip_codes TEXT[],
  affected_cities TEXT[],
  state_code VARCHAR(2),
  lat DECIMAL(10, 7),
  lng DECIMAL(10, 7),
  nws_event_id VARCHAR(100),
  nws_alert_url VARCHAR(500),
  event_start TIMESTAMPTZ NOT NULL,
  event_end TIMESTAMPTZ,
  notification_sent BOOLEAN DEFAULT FALSE,
  notification_sent_at TIMESTAMPTZ,
  ad_generated BOOLEAN DEFAULT FALSE,
  raw_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_storm_events_user_id ON storm_events(user_id);
CREATE INDEX idx_storm_events_service_area ON storm_events(service_area_id);
CREATE INDEX idx_storm_events_timestamp ON storm_events(event_start DESC);
CREATE INDEX idx_storm_events_state ON storm_events(state_code);
CREATE INDEX idx_storm_events_type ON storm_events(event_type);

-- Generated ads
CREATE TABLE IF NOT EXISTS generated_ads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  storm_event_id UUID REFERENCES storm_events(id) ON DELETE SET NULL,
  service_area_id UUID REFERENCES service_areas(id) ON DELETE SET NULL,
  headline VARCHAR(255),
  primary_text TEXT,
  description TEXT,
  call_to_action VARCHAR(50) DEFAULT 'LEARN_MORE',
  image_url VARCHAR(500),
  image_s3_key VARCHAR(500),
  ad_variants JSONB,
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'preview', 'published', 'paused', 'archived')),
  target_audience JSONB,
  budget_daily DECIMAL(10, 2),
  ai_model VARCHAR(100),
  generation_prompt TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_generated_ads_user_id ON generated_ads(user_id);
CREATE INDEX idx_generated_ads_storm_id ON generated_ads(storm_event_id);
CREATE INDEX idx_generated_ads_status ON generated_ads(status);

-- Facebook campaigns
CREATE TABLE IF NOT EXISTS facebook_campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  generated_ad_id UUID REFERENCES generated_ads(id) ON DELETE SET NULL,
  storm_event_id UUID REFERENCES storm_events(id) ON DELETE SET NULL,
  fb_campaign_id VARCHAR(100),
  fb_adset_id VARCHAR(100),
  fb_ad_id VARCHAR(100),
  campaign_name VARCHAR(255),
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'active', 'paused', 'completed', 'error')),
  objective VARCHAR(50) DEFAULT 'LEAD_GENERATION',
  daily_budget DECIMAL(10, 2),
  lifetime_budget DECIMAL(10, 2),
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  targeting JSONB,
  error_message TEXT,
  published_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fb_campaigns_user_id ON facebook_campaigns(user_id);
CREATE INDEX idx_fb_campaigns_status ON facebook_campaigns(status);
CREATE INDEX idx_fb_campaigns_fb_id ON facebook_campaigns(fb_campaign_id);

-- Performance metrics
CREATE TABLE IF NOT EXISTS performance_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES facebook_campaigns(id) ON DELETE CASCADE,
  generated_ad_id UUID REFERENCES generated_ads(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  leads INTEGER DEFAULT 0,
  spend DECIMAL(10, 2) DEFAULT 0,
  reach INTEGER DEFAULT 0,
  frequency DECIMAL(5, 2),
  ctr DECIMAL(6, 4),
  cpc DECIMAL(10, 2),
  cpl DECIMAL(10, 2),
  roas DECIMAL(6, 2),
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, date)
);

CREATE INDEX idx_perf_metrics_user_id ON performance_metrics(user_id);
CREATE INDEX idx_perf_metrics_campaign_id ON performance_metrics(campaign_id);
CREATE INDEX idx_perf_metrics_date ON performance_metrics(date DESC);

-- Leads (optional)
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES facebook_campaigns(id) ON DELETE SET NULL,
  storm_event_id UUID REFERENCES storm_events(id) ON DELETE SET NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  email VARCHAR(255),
  phone VARCHAR(20),
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(50),
  zip_code VARCHAR(10),
  property_type VARCHAR(50),
  damage_description TEXT,
  fb_lead_id VARCHAR(100),
  source VARCHAR(50) DEFAULT 'facebook',
  status VARCHAR(20) DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'converted', 'lost')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_leads_user_id ON leads(user_id);
CREATE INDEX idx_leads_campaign_id ON leads(campaign_id);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_created ON leads(created_at DESC);

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_connected_accounts_updated_at BEFORE UPDATE ON connected_accounts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_areas_updated_at BEFORE UPDATE ON service_areas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_generated_ads_updated_at BEFORE UPDATE ON generated_ads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_facebook_campaigns_updated_at BEFORE UPDATE ON facebook_campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
