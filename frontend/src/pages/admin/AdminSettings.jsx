import React, { useState, useEffect } from 'react';
import { adminAPI } from '../../services/api';

const SETTING_GROUPS = [
  {
    title: 'Stripe Billing',
    icon: '💳',
    description: 'Configure Stripe keys and price IDs for subscription billing',
    keys: ['stripe_secret_key', 'stripe_publishable_key', 'stripe_webhook_secret',
           'stripe_price_starter', 'stripe_price_professional', 'stripe_price_enterprise'],
  },
  {
    title: 'AI & Integrations',
    icon: '🤖',
    description: 'API keys for Claude, Meta, AWS',
    keys: ['claude_api_key', 'meta_app_id', 'meta_app_secret',
           'aws_access_key_id', 'aws_secret_access_key', 'aws_s3_bucket'],
  },
  {
    title: 'Email & Notifications',
    icon: '📧',
    description: 'Platform-level email configuration',
    keys: ['resend_api_key', 'platform_email_from'],
  },
  {
    title: 'Platform Behaviour',
    icon: '⚙️',
    description: 'Trial days, limits, and feature flags',
    keys: ['trial_days', 'storm_poll_interval_min', 'max_ads_per_storm',
           'maintenance_mode', 'new_signups_enabled'],
  },
];

function SettingField({ setting, value, onChange }) {
  const [show, setShow] = useState(false);

  if (setting.value_type === 'boolean') {
    return (
      <label className="flex items-center justify-between cursor-pointer">
        <div>
          <p className="text-white text-sm font-medium">{setting.key.replace(/_/g, ' ')}</p>
          <p className="text-gray-500 text-xs">{setting.description}</p>
        </div>
        <div
          onClick={() => onChange(value === 'true' ? 'false' : 'true')}
          className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${value === 'true' ? 'bg-green-600' : 'bg-gray-700'}`}
        >
          <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${value === 'true' ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </div>
      </label>
    );
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-1">
        {setting.key.replace(/_/g, ' ')}
        {setting.is_secret && <span className="ml-2 text-xs text-yellow-500">🔒 secret</span>}
      </label>
      <p className="text-gray-500 text-xs mb-2">{setting.description}</p>
      <div className="flex gap-2">
        <input
          type={setting.is_secret && !show ? 'password' : 'text'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={setting.has_value && value === '••••••••' ? '(saved — enter new value to change)' : ''}
          className="flex-1 bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 placeholder-gray-600"
        />
        {setting.is_secret && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-white text-xs"
          >
            {show ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AdminSettings() {
  const [settings, setSettings] = useState({});
  const [rawSettings, setRawSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    adminAPI.getSettings()
      .then(({ data }) => {
        setRawSettings(data);
        const map = {};
        data.forEach((s) => { map[s.key] = s.value || ''; });
        setSettings(map);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (groupKeys) => {
    setSaving(true);
    setMessage('');
    try {
      const updates = groupKeys.map((key) => ({ key, value: settings[key] }));
      await adminAPI.updateSettings(updates);
      setMessage('Settings saved successfully');
    } catch (err) {
      setMessage('Error: ' + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const getSettingMeta = (key) => rawSettings.find((s) => s.key === key) || {};

  if (loading) return <div className="p-6 text-gray-400">Loading settings...</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Platform Settings</h1>
        <p className="text-gray-400 text-sm mt-1">Configure API keys, billing, and platform behaviour</p>
      </div>

      {message && (
        <div className={`mb-5 p-3 rounded-lg text-sm border ${message.startsWith('Error') ? 'bg-red-900/30 border-red-800 text-red-400' : 'bg-green-900/30 border-green-800 text-green-400'}`}>
          {message}
        </div>
      )}

      <div className="space-y-6">
        {SETTING_GROUPS.map((group) => (
          <div key={group.title} className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-white font-semibold flex items-center gap-2">
                  <span>{group.icon}</span> {group.title}
                </h2>
                <p className="text-gray-400 text-sm mt-0.5">{group.description}</p>
              </div>
              <button
                onClick={() => handleSave(group.keys)}
                disabled={saving}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg shrink-0"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>

            <div className="space-y-5">
              {group.keys.map((key) => {
                const meta = getSettingMeta(key);
                if (!meta.key) return null;
                return (
                  <SettingField
                    key={key}
                    setting={meta}
                    value={settings[key] || ''}
                    onChange={(val) => setSettings((prev) => ({ ...prev, [key]: val }))}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Danger zone */}
      <div className="bg-red-950/20 border border-red-900/50 rounded-xl p-6 mt-6">
        <h2 className="text-red-400 font-semibold mb-3">⚠️ Danger Zone</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium">Maintenance Mode</p>
              <p className="text-gray-400 text-xs">Block all user access with a maintenance message</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <div
                onClick={() => setSettings((prev) => ({
                  ...prev,
                  maintenance_mode: prev.maintenance_mode === 'true' ? 'false' : 'true',
                }))}
                className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${settings.maintenance_mode === 'true' ? 'bg-red-600' : 'bg-gray-700'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings.maintenance_mode === 'true' ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
            </label>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium">New Signups</p>
              <p className="text-gray-400 text-xs">Disable to prevent new registrations</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <div
                onClick={() => setSettings((prev) => ({
                  ...prev,
                  new_signups_enabled: prev.new_signups_enabled === 'true' ? 'false' : 'true',
                }))}
                className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${settings.new_signups_enabled === 'true' ? 'bg-green-600' : 'bg-gray-700'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings.new_signups_enabled === 'true' ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
            </label>
          </div>
        </div>
        <button
          onClick={() => handleSave(['maintenance_mode', 'new_signups_enabled'])}
          className="mt-4 text-sm bg-red-900/30 border border-red-800 text-red-400 hover:bg-red-900/50 px-4 py-2 rounded-lg"
        >
          Save Danger Zone Settings
        </button>
      </div>
    </div>
  );
}
