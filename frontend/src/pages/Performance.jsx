import React, { useState, useEffect } from 'react';
import { metricsAPI } from '../services/api';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

export default function Performance() {
  const [metrics, setMetrics] = useState(null);
  const [byCampaign, setByCampaign] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('30');

  useEffect(() => {
    Promise.all([
      metricsAPI.aggregated({ since: period }),
      metricsAPI.byCampaign(),
    ])
      .then(([m, c]) => {
        setMetrics(m.data);
        setByCampaign(c.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [period]);

  if (loading) return <div className="p-6 text-gray-400">Loading metrics...</div>;

  const totals = metrics?.totals || {};
  const daily = (metrics?.daily || []).map((d) => ({
    date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    Impressions: parseInt(d.impressions),
    Clicks: parseInt(d.clicks),
    Leads: parseInt(d.leads),
    Spend: parseFloat(d.spend),
  }));

  const statItems = [
    { label: 'Impressions', value: parseInt(totals.total_impressions || 0).toLocaleString(), color: 'text-blue-400' },
    { label: 'Clicks', value: parseInt(totals.total_clicks || 0).toLocaleString(), color: 'text-green-400' },
    { label: 'Leads', value: parseInt(totals.total_leads || 0).toLocaleString(), color: 'text-yellow-400' },
    { label: 'Total Spend', value: `$${parseFloat(totals.total_spend || 0).toFixed(2)}`, color: 'text-purple-400' },
    { label: 'Avg CTR', value: `${parseFloat(totals.avg_ctr || 0).toFixed(2)}%`, color: 'text-blue-400' },
    { label: 'Avg CPC', value: totals.avg_cpc > 0 ? `$${parseFloat(totals.avg_cpc).toFixed(2)}` : '—', color: 'text-green-400' },
    { label: 'Avg CPL', value: totals.avg_cpl > 0 ? `$${parseFloat(totals.avg_cpl).toFixed(2)}` : '—', color: 'text-yellow-400' },
    { label: 'Storms Detected', value: metrics?.storm_count || 0, color: 'text-red-400' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Performance</h1>
          <p className="text-gray-400 text-sm mt-1">Campaign analytics and ROI tracking</p>
        </div>
        <select
          value={period}
          onChange={(e) => { setPeriod(e.target.value); setLoading(true); }}
          className="bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {statItems.map((s) => (
          <div key={s.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {daily.length > 0 && (
        <>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
            <h2 className="text-white font-semibold mb-4">Impressions & Clicks</h2>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" stroke="#6B7280" tick={{ fontSize: 11 }} />
                <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} />
                <Legend />
                <Line type="monotone" dataKey="Impressions" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Clicks" stroke="#10B981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
            <h2 className="text-white font-semibold mb-4">Leads & Spend</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" stroke="#6B7280" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" stroke="#6B7280" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" stroke="#6B7280" tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} />
                <Legend />
                <Bar yAxisId="left" dataKey="Leads" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="Spend" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {byCampaign.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h2 className="text-white font-semibold mb-4">Campaign Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 border-b border-gray-800">
                  <th className="text-left pb-3">Campaign</th>
                  <th className="text-right pb-3">Impressions</th>
                  <th className="text-right pb-3">Clicks</th>
                  <th className="text-right pb-3">CTR</th>
                  <th className="text-right pb-3">Leads</th>
                  <th className="text-right pb-3">Spend</th>
                  <th className="text-right pb-3">CPL</th>
                </tr>
              </thead>
              <tbody>
                {byCampaign.map((c) => (
                  <tr key={c.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                    <td className="py-3 text-white truncate max-w-48">{c.campaign_name}</td>
                    <td className="py-3 text-right text-gray-300">{parseInt(c.impressions).toLocaleString()}</td>
                    <td className="py-3 text-right text-gray-300">{parseInt(c.clicks).toLocaleString()}</td>
                    <td className="py-3 text-right text-gray-300">{parseFloat(c.ctr || 0).toFixed(2)}%</td>
                    <td className="py-3 text-right text-yellow-400">{parseInt(c.leads)}</td>
                    <td className="py-3 text-right text-gray-300">${parseFloat(c.spend).toFixed(2)}</td>
                    <td className="py-3 text-right text-gray-300">{c.cpl > 0 ? `$${parseFloat(c.cpl).toFixed(2)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
