import React, { useState, useEffect } from 'react';
import { adminAPI } from '../../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

function Stat({ label, value, sub, color = 'text-white' }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-400 text-xs mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [signups, setSignups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([adminAPI.getOverview(), adminAPI.getSignups({ days: 30 })])
      .then(([o, s]) => {
        setData(o.data);
        setSignups(s.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;
  if (!data) return null;

  const { users, storms, ads, campaigns, performance, mrr } = data;

  const chartData = signups.map((s) => ({
    date: new Date(s.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    Signups: parseInt(s.signups),
    Starter: parseInt(s.starter),
    Professional: parseInt(s.professional),
    Enterprise: parseInt(s.enterprise),
  }));

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Platform Overview</h1>
        <p className="text-gray-400 text-sm mt-1">Real-time metrics across all accounts</p>
      </div>

      {/* Revenue */}
      <div className="bg-gradient-to-r from-red-900/30 to-orange-900/20 border border-red-800/50 rounded-xl p-5 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-red-300 text-sm font-medium">Monthly Recurring Revenue</p>
            <p className="text-white text-4xl font-bold mt-1">${mrr.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-gray-400">{users.active} active subscribers</p>
            <p className="text-gray-500 text-xs mt-1">{users.trial} in trial · {users.cancelled} cancelled</p>
          </div>
        </div>
      </div>

      {/* User stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Stat label="Total Users"    value={parseInt(users.total).toLocaleString()}        sub={`+${users.new_7d} this week`}        color="text-blue-400" />
        <Stat label="Active"         value={parseInt(users.active).toLocaleString()}       sub="Paying subscribers"                   color="text-green-400" />
        <Stat label="On Trial"       value={parseInt(users.trial).toLocaleString()}        sub="14-day free trial"                    color="text-yellow-400" />
        <Stat label="Suspended"      value={parseInt(users.suspended).toLocaleString()}    sub="Accounts restricted"                  color="text-red-400" />
      </div>

      {/* Tier breakdown */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Starter ($49.99)', count: users.starter, color: 'text-blue-400' },
          { label: 'Professional ($99.99)', count: users.professional, color: 'text-purple-400' },
          { label: 'Enterprise ($299)', count: users.enterprise, color: 'text-orange-400' },
        ].map(({ label, count, color }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${color}`}>{parseInt(count)}</p>
            <p className="text-gray-400 text-xs mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Platform activity */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Stat label="Storm Events"   value={parseInt(storms.total).toLocaleString()}         sub={`${storms.last_30d} last 30d`} />
        <Stat label="Ads Generated"  value={parseInt(ads.total).toLocaleString()}            sub={`${ads.published} published`} />
        <Stat label="Campaigns"      value={parseInt(campaigns.total).toLocaleString()}      sub={`${campaigns.active} live`} />
        <Stat label="Total Ad Spend" value={`$${parseFloat(performance.total_ad_spend || 0).toFixed(0)}`} sub={`${parseInt(performance.total_leads || 0)} leads`} />
      </div>

      {/* Signup chart */}
      {chartData.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h2 className="text-white font-semibold mb-4">New Signups (Last 30 Days)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#6B7280" tick={{ fontSize: 11 }} />
              <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} />
              <Line type="monotone" dataKey="Signups" stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Professional" stroke="#8B5CF6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Enterprise" stroke="#F59E0B" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
