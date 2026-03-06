import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { campaignsAPI } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function CampaignList() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    campaignsAPI.list()
      .then(({ data }) => setCampaigns(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handlePause = async (id) => {
    await campaignsAPI.pause(id);
    setCampaigns((prev) => prev.map((c) => c.id === id ? { ...c, status: 'paused' } : c));
  };

  const handleResume = async (id) => {
    await campaignsAPI.resume(id);
    setCampaigns((prev) => prev.map((c) => c.id === id ? { ...c, status: 'active' } : c));
  };

  const handleActivate = async (id) => {
    await campaignsAPI.activate(id);
    setCampaigns((prev) => prev.map((c) => c.id === id ? { ...c, status: 'active' } : c));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Campaigns</h1>
        <p className="text-gray-400 text-sm mt-1">{campaigns.length} total campaigns</p>
      </div>

      {loading ? (
        <div className="text-center text-gray-500 py-12">Loading...</div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-4xl mb-3">🚀</p>
          <p className="text-lg font-medium text-gray-400">No campaigns yet</p>
          <p className="text-sm mt-2">Publish an ad to create your first campaign</p>
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((campaign) => (
            <div key={campaign.id} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <Link
                    to={`/dashboard/campaigns/${campaign.id}`}
                    className="text-white font-semibold hover:text-blue-400 transition-colors"
                  >
                    {campaign.campaign_name}
                  </Link>
                  <p className="text-gray-400 text-sm mt-1">
                    {campaign.event_type && `${campaign.event_type} storm · `}
                    ${parseFloat(campaign.daily_budget || 0).toFixed(2)}/day
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    campaign.status === 'active' ? 'bg-green-900/40 text-green-400' :
                    campaign.status === 'paused' ? 'bg-yellow-900/40 text-yellow-400' :
                    campaign.status === 'pending' ? 'bg-blue-900/40 text-blue-400' :
                    'bg-gray-700 text-gray-400'
                  }`}>
                    {campaign.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mt-4 text-center">
                <div>
                  <p className="text-white font-bold">{parseInt(campaign.total_spend || 0).toLocaleString()}</p>
                  <p className="text-gray-500 text-xs">Spend $</p>
                </div>
                <div>
                  <p className="text-white font-bold">{parseInt(campaign.total_leads || 0)}</p>
                  <p className="text-gray-500 text-xs">Leads</p>
                </div>
                <div>
                  <p className="text-white font-bold">
                    {campaign.total_leads > 0 && campaign.total_spend > 0
                      ? `$${(parseFloat(campaign.total_spend) / parseInt(campaign.total_leads)).toFixed(2)}`
                      : '—'}
                  </p>
                  <p className="text-gray-500 text-xs">CPL</p>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                {campaign.status === 'pending' && (
                  <button
                    onClick={() => handleActivate(campaign.id)}
                    className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg"
                  >
                    Go Live
                  </button>
                )}
                {campaign.status === 'active' && (
                  <button
                    onClick={() => handlePause(campaign.id)}
                    className="text-xs bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1.5 rounded-lg"
                  >
                    Pause
                  </button>
                )}
                {campaign.status === 'paused' && (
                  <button
                    onClick={() => handleResume(campaign.id)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg"
                  >
                    Resume
                  </button>
                )}
                <Link
                  to={`/dashboard/campaigns/${campaign.id}`}
                  className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg"
                >
                  View Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CampaignDetail() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    campaignsAPI.get(id)
      .then(({ data }) => setCampaign(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;
  if (!campaign) return <div className="p-6 text-gray-400">Campaign not found</div>;

  const chartData = (campaign.metrics || []).map((m) => ({
    date: new Date(m.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    impressions: parseInt(m.impressions),
    clicks: parseInt(m.clicks),
    leads: parseInt(m.leads),
    spend: parseFloat(m.spend),
  })).reverse();

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link to="/dashboard/campaigns" className="text-gray-400 hover:text-white text-sm mb-6 inline-flex items-center gap-1">
        ← Back to Campaigns
      </Link>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mt-4">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-white text-xl font-bold">{campaign.campaign_name}</h1>
            <p className="text-gray-400 text-sm mt-1 capitalize">{campaign.status}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            campaign.status === 'active' ? 'bg-green-900/40 text-green-400' :
            campaign.status === 'paused' ? 'bg-yellow-900/40 text-yellow-400' :
            'bg-gray-700 text-gray-400'
          }`}>
            {campaign.status}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            ['Daily Budget', `$${parseFloat(campaign.daily_budget || 0).toFixed(2)}`],
            ['Published', campaign.published_at ? new Date(campaign.published_at).toLocaleDateString() : 'Not published'],
            ['Headline', campaign.headline || '—'],
            ['Event', campaign.event_type || '—'],
          ].map(([label, value]) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3">
              <p className="text-gray-400 text-xs">{label}</p>
              <p className="text-white font-medium text-sm mt-1 truncate">{value}</p>
            </div>
          ))}
        </div>

        {chartData.length > 0 && (
          <div className="mb-6">
            <h2 className="text-white font-semibold mb-4">Performance Over Time</h2>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" stroke="#6B7280" tick={{ fontSize: 11 }} />
                <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151' }} />
                <Line type="monotone" dataKey="impressions" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="clicks" stroke="#10B981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="leads" stroke="#F59E0B" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
