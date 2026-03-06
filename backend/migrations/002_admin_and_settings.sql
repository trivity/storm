-- Migration 002: Admin role, platform settings, Stripe

-- Add admin role to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'superadmin'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_reason TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_stripe ON users(stripe_customer_id);

-- Platform settings (key-value store for admin-configurable values)
CREATE TABLE IF NOT EXISTS platform_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(100) UNIQUE NOT NULL,
  value TEXT,
  value_type VARCHAR(20) DEFAULT 'string' CHECK (value_type IN ('string', 'number', 'boolean', 'json')),
  description TEXT,
  is_secret BOOLEAN DEFAULT FALSE,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_platform_settings_key ON platform_settings(key);

-- Insert default platform settings
INSERT INTO platform_settings (key, value, value_type, description, is_secret) VALUES
  ('stripe_secret_key',       '',     'string',  'Stripe secret key (sk_live_... or sk_test_...)', TRUE),
  ('stripe_publishable_key',  '',     'string',  'Stripe publishable key (pk_live_... or pk_test_...)', FALSE),
  ('stripe_webhook_secret',   '',     'string',  'Stripe webhook signing secret', TRUE),
  ('stripe_price_starter',    '',     'string',  'Stripe Price ID for Starter plan ($49.99/mo)', FALSE),
  ('stripe_price_professional','',    'string',  'Stripe Price ID for Professional plan ($99.99/mo)', FALSE),
  ('stripe_price_enterprise', '',     'string',  'Stripe Price ID for Enterprise plan ($299/mo)', FALSE),
  ('trial_days',              '14',   'number',  'Number of free trial days for new signups', FALSE),
  ('platform_email_from',     'alerts@stormdetectai.com', 'string', 'From address for platform emails', FALSE),
  ('resend_api_key',          '',     'string',  'Platform Resend API key for system emails', TRUE),
  ('meta_app_id',             '',     'string',  'Meta App ID for OAuth', FALSE),
  ('meta_app_secret',         '',     'string',  'Meta App Secret for OAuth', TRUE),
  ('claude_api_key',          '',     'string',  'Anthropic Claude API key for ad generation', TRUE),
  ('aws_access_key_id',       '',     'string',  'AWS Access Key for S3 image uploads', TRUE),
  ('aws_secret_access_key',   '',     'string',  'AWS Secret Key for S3 image uploads', TRUE),
  ('aws_s3_bucket',           '',     'string',  'S3 bucket name for ad images', FALSE),
  ('storm_poll_interval_min', '15',   'number',  'How often to poll NWS for new storms (minutes)', FALSE),
  ('max_ads_per_storm',       '3',    'number',  'Max ad variants to generate per storm event', FALSE),
  ('maintenance_mode',        'false','boolean', 'Put platform in maintenance mode', FALSE),
  ('new_signups_enabled',     'true', 'boolean', 'Allow new user registrations', FALSE)
ON CONFLICT (key) DO NOTHING;

-- Admin activity log
CREATE TABLE IF NOT EXISTS admin_activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID NOT NULL REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(50),
  target_id UUID,
  details JSONB,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_log_admin ON admin_activity_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_log_created ON admin_activity_log(created_at DESC);

-- Stripe webhook events log
CREATE TABLE IF NOT EXISTS stripe_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_event_id VARCHAR(100) UNIQUE NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  data JSONB,
  processed BOOLEAN DEFAULT FALSE,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stripe_events_type ON stripe_events(event_type);
