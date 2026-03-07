import React, { useState, useEffect } from 'react';
import { accountsAPI } from '../services/api';

const PROVIDERS = [
  {
    id: 'meta',
    name: 'Meta / Facebook Ads',
    icon: '📘',
    description: 'Connect your Facebook Ad Account to publish ads automatically',
    fields: [{ key: 'meta_ad_account_id', label: 'Ad Account ID', placeholder: 'act_1234567890' },
             { key: 'meta_page_id', label: 'Page ID', placeholder: '1234567890' }],
    useOAuth: true,
  },
  {
    id: 'resend',
    name: 'Resend (Email)',
    icon: '📧',
    description: 'Your Resend API key for sending storm alert emails',
    fields: [{ key: 'api_key', label: 'API Key', placeholder: 're_...', secret: true }],
  },
  {
    id: 'twilio',
    name: 'Twilio (SMS)',
    icon: '📱',
    description: 'Your Twilio credentials for SMS storm alerts',
    fields: [
      { key: 'api_key', label: 'Account SID', placeholder: 'ACxxxxxxxxxxxxxxx', secret: true },
      { key: 'api_secret', label: 'Auth Token', placeholder: 'your_auth_token', secret: true },
      { key: 'account_name', label: 'From Phone Number', placeholder: '+15551234567' },
    ],
  },
  {
    id: 'textgrid',
    name: 'TextGrid (SMS)',
    icon: '💬',
    description: 'Alternative SMS provider via TextGrid. Use if you prefer TextGrid over Twilio.',
    docsUrl: 'https://textgrid.com',
    fields: [
      { key: 'api_key', label: 'Account SID', placeholder: 'Your TextGrid Account SID', secret: true },
      { key: 'api_secret', label: 'Auth Token', placeholder: 'Your TextGrid Auth Token', secret: true },
      { key: 'account_name', label: 'From Phone Number', placeholder: '+15551234567' },
    ],
  },
  {
    id: 'anthropic',
    name: 'Claude / Anthropic (AI)',
    icon: '🤖',
    description: 'Use your own Anthropic API key for AI ad generation. Falls back to platform key if not set.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    fields: [{ key: 'api_key', label: 'API Key', placeholder: 'sk-ant-...', secret: true }],
  },
  {
    id: 'openweathermap',
    name: 'OpenWeatherMap (Premium)',
    icon: '🌤️',
    description: 'Optional premium weather API for enhanced storm data',
    fields: [{ key: 'api_key', label: 'API Key', placeholder: 'your_api_key', secret: true }],
  },
];

function ProviderCard({ provider, connected, onConnect, onDisconnect }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await onConnect({ provider: provider.id, ...form });
      setShowForm(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect');
    } finally {
      setLoading(false);
    }
  };

  const handleMetaOAuth = async () => {
    const { data } = await accountsAPI.getMetaOAuthUrl();
    window.location.href = data.url;
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{provider.icon}</span>
          <div>
            <h3 className="text-white font-semibold">{provider.name}</h3>
            <p className="text-gray-400 text-sm mt-0.5">{provider.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {connected ? (
            <>
              <span className="px-2 py-1 bg-green-900/30 border border-green-800 text-green-400 rounded-full text-xs">
                Connected
              </span>
              <button
                onClick={() => onDisconnect(connected.id)}
                className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded"
              >
                Disconnect
              </button>
            </>
          ) : (
            <button
              onClick={() => provider.useOAuth ? handleMetaOAuth() : setShowForm(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-1.5 rounded-lg"
            >
              Connect
            </button>
          )}
        </div>
      </div>

      {connected && (
        <div className="text-xs text-gray-500 mt-2">
          {connected.account_name && <span>Account: {connected.account_name} · </span>}
          Connected {new Date(connected.created_at).toLocaleDateString()}
        </div>
      )}

      {!connected && provider.docsUrl && (
        <div className="mt-2">
          <a
            href={provider.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 text-xs underline"
          >
            View {provider.name.split(' ')[0]} docs →
          </a>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-gray-800 pt-4">
          {provider.fields.map((field) => (
            <div key={field.key}>
              <label className="block text-sm font-medium text-gray-300 mb-1">{field.label}</label>
              <input
                type={field.secret ? 'password' : 'text'}
                placeholder={field.placeholder}
                value={form[field.key] || ''}
                onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ))}
          {error && <p className="text-red-400 text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg"
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="bg-gray-800 text-gray-300 text-sm px-4 py-2 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function Integrations() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    accountsAPI.list()
      .then(({ data }) => setAccounts(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleConnect = async (data) => {
    await accountsAPI.connect(data);
    const { data: updated } = await accountsAPI.list();
    setAccounts(updated);
  };

  const handleDisconnect = async (id) => {
    if (!window.confirm('Disconnect this account?')) return;
    await accountsAPI.disconnect(id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Integrations</h1>
        <p className="text-gray-400 text-sm mt-1">Connect your own API keys — you control your data and billing</p>
      </div>

      {/* SMS provider note */}
      {accounts.some((a) => a.provider === 'twilio' && a.is_active) &&
       accounts.some((a) => a.provider === 'textgrid' && a.is_active) && (
        <div className="mb-4 px-4 py-3 bg-yellow-900/20 border border-yellow-700/50 rounded-lg text-yellow-400 text-sm">
          Both Twilio and TextGrid are connected. Twilio will be used for SMS alerts. Disconnect Twilio to use TextGrid instead.
        </div>
      )}

      <div className="space-y-4">
        {PROVIDERS.map((provider) => {
          const connected = accounts.find((a) => a.provider === provider.id);
          return (
            <ProviderCard
              key={provider.id}
              provider={provider}
              connected={connected}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
            />
          );
        })}
      </div>
    </div>
  );
}
