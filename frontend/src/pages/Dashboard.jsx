import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { metricsAPI, stormsAPI, campaignsAPI } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

function StatCard({ label, value, sub, color = 'blue' }) {
  const colors = {
    blue: 'text-blue-400',
    green: 'text-green-400',
    red: 'text-red-400',
    yellow: 'text-yellow-400',
  };
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <p className="text-gray-400 text-sm">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${colors[color]}`}>{value}</p>
      {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [recentStorms, setRecentStorms] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      metricsAPI.aggregated({ since: '30' }),
      stormsAPI.list({ limit: 5 }),
      campaignsAPI.list({ limit: 5 }),
    ])
      .then(([m, s, c]) => {
        setMetrics(m.data);
        setRecentStorms(s.data.storms || []);
        setCampaigns(c.data || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-400">Loading dashboard...</div>
      </div>
    );
  }

  const totals = metrics?.totals || {};
  const daily = metrics?.daily || [];

  const chartData = daily.map((d) => ({
    date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    impressions: parseInt(d.impressions),
    clicks: parseInt(d.clicks),
    leads: parseInt(d.leads),
    spend: parseFloat(d.spend),
  }));

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-400 text-sm mt-1">Last 30 days performance overview</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Impressions"
          value={parseInt(totals.total_impressions || 0).toLocaleString()}
          sub="Ad views"
          color="blue"
        />
        <StatCard
          label="Total Clicks"
          value={parseInt(totals.total_clicks || 0).toLocaleString()}
          sub={`${parseFloat(totals.avg_ctr || 0).toFixed(2)}% CTR`}
          color="green"
        />
        <StatCard
          label="Total Leads"
          value={parseInt(totals.total_leads || 0).toLocaleString()}
          sub={totals.avg_cpl > 0 ? `$${parseFloat(totals.avg_cpl).toFixed(2)} CPL` : 'No spend yet'}
          color="yellow"
        />
        <StatCard
          label="Total Spend"
          value={`$${parseFloat(totals.total_spend || 0).toFixed(2)}`}
          sub={`${metrics?.storm_count || 0} storms detected`}
          color="red"
        />
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
          <h2 className="text-white font-semibold mb-4">Performance Trend</h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#6B7280" tick={{ fontSize: 11 }} />
              <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                labelStyle={{ color: '#9CA3AF' }}
              />
              <Line type="monotone" dataKey="impressions" stroke="#3B82F6" strokeWidth={2} dot={false} name="Impressions" />
              <Line type="monotone" dataKey="clicks" stroke="#10B981" strokeWidth={2} dot={false} name="Clicks" />
              <Line type="monotone" dataKey="leads" stroke="#F59E0B" strokeWidth={2} dot={false} name="Leads" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Storms */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold">Recent Storm Events</h2>
            <Link to="/dashboard/storms" className="text-blue-400 text-sm hover:text-blue-300">View all</Link>
          </div>
          {recentStorms.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p className="text-2xl mb-2">⛈️</p>
              <p className="text-sm">No storm events yet</p>
              <p className="text-xs mt-1">Add service areas to start monitoring</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentStorms.map((storm) => (
                <Link
                  key={storm.id}
                  to={`/dashboard/storms/${storm.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-800 hover:bg-gray-750 transition-colors"
                >
                  <div>
                    <p className="text-white text-sm font-medium">{storm.location_name || 'Unknown Location'}</p>
                    <p className="text-gray-400 text-xs">
                      {storm.event_type} · {storm.state_code} ·{' '}
                      {new Date(storm.event_start).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    storm.severity === 'extreme' ? 'bg-red-900/40 text-red-400' :
                    storm.severity === 'severe' ? 'bg-orange-900/40 text-orange-400' :
                    'bg-yellow-900/40 text-yellow-400'
                  }`}>
                    {storm.severity}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Campaigns */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold">Active Campaigns</h2>
            <Link to="/dashboard/campaigns" className="text-blue-400 text-sm hover:text-blue-300">View all</Link>
          </div>
          {campaigns.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p className="text-2xl mb-2">🚀</p>
              <p className="text-sm">No campaigns yet</p>
              <p className="text-xs mt-1">Generate an ad from a storm event to get started</p>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((campaign) => (
                <Link
                  key={campaign.id}
                  to={`/dashboard/campaigns/${campaign.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-800 hover:bg-gray-750 transition-colors"
                >
                  <div>
                    <p className="text-white text-sm font-medium truncate max-w-48">{campaign.campaign_name}</p>
                    <p className="text-gray-400 text-xs">
                      ${parseFloat(campaign.total_spend || 0).toFixed(2)} spent ·{' '}
                      {parseInt(campaign.total_leads || 0)} leads
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    campaign.status === 'active' ? 'bg-green-900/40 text-green-400' :
                    campaign.status === 'paused' ? 'bg-gray-700 text-gray-400' :
                    'bg-blue-900/40 text-blue-400'
                  }`}>
                    {campaign.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
