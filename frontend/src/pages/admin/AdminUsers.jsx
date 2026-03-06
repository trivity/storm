import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { adminAPI } from '../../services/api';

const TIER_COLORS = {
  starter:      'bg-blue-900/30 text-blue-400 border-blue-800',
  professional: 'bg-purple-900/30 text-purple-400 border-purple-800',
  enterprise:   'bg-orange-900/30 text-orange-400 border-orange-800',
};

const STATUS_COLORS = {
  active:    'bg-green-900/30 text-green-400',
  trial:     'bg-yellow-900/30 text-yellow-400',
  inactive:  'bg-gray-700 text-gray-400',
  cancelled: 'bg-red-900/30 text-red-400',
};

export function AdminUserList() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 25;

  const load = useCallback(() => {
    setLoading(true);
    adminAPI.listUsers({ search, tier: tierFilter, status: statusFilter, limit, offset: page * limit })
      .then(({ data }) => { setUsers(data.users); setTotal(data.total); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, tierFilter, statusFilter, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Users</h1>
          <p className="text-gray-400 text-sm mt-1">{total} total accounts</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          placeholder="Search email, company..."
          className="bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        <select
          value={tierFilter}
          onChange={(e) => { setTierFilter(e.target.value); setPage(0); }}
          className="bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All tiers</option>
          <option value="starter">Starter</option>
          <option value="professional">Professional</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          className="bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="trial">Trial</option>
          <option value="inactive">Inactive</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button onClick={load} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded-lg text-sm">
          Refresh
        </button>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 text-xs">
                <th className="text-left px-4 py-3">User</th>
                <th className="text-left px-4 py-3">Company</th>
                <th className="text-center px-4 py-3">Tier</th>
                <th className="text-center px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Storms</th>
                <th className="text-right px-4 py-3">Ads</th>
                <th className="text-right px-4 py-3">Spend</th>
                <th className="text-left px-4 py-3">Joined</th>
                <th className="text-center px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-8 text-gray-500">Loading...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-8 text-gray-500">No users found</td></tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className={`border-b border-gray-800/50 hover:bg-gray-800/30 ${user.is_suspended ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="text-white font-medium truncate max-w-44">{user.email}</p>
                      <p className="text-gray-500 text-xs">{user.first_name} {user.last_name}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-300 truncate max-w-36">{user.company_name}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs border ${TIER_COLORS[user.subscription_tier] || ''}`}>
                        {user.subscription_tier}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {user.is_suspended ? (
                        <span className="px-2 py-0.5 rounded text-xs bg-red-900/50 text-red-400">suspended</span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[user.subscription_status] || ''}`}>
                          {user.subscription_status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-300">{user.storm_count}</td>
                    <td className="px-4 py-3 text-right text-gray-300">{user.ad_count}</td>
                    <td className="px-4 py-3 text-right text-gray-300">${parseFloat(user.total_spend || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{new Date(user.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-center">
                      <Link
                        to={`/admin/users/${user.id}`}
                        className="text-xs text-blue-400 hover:text-blue-300 px-2 py-1 rounded bg-blue-900/20 hover:bg-blue-900/40"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800">
            <p className="text-gray-500 text-xs">{page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1 bg-gray-800 text-gray-300 rounded text-xs disabled:opacity-40"
              >
                Prev
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * limit >= total}
                className="px-3 py-1 bg-gray-800 text-gray-300 rounded text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminUserDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [suspendReason, setSuspendReason] = useState('');
  const [showSuspend, setShowSuspend] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    adminAPI.getUser(id)
      .then(({ data }) => {
        setUser(data);
        setEditForm({
          subscription_tier: data.subscription_tier,
          subscription_status: data.subscription_status,
          admin_notes: data.admin_notes || '',
        });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminAPI.updateUser(id, editForm);
      setMessage('User updated successfully');
      setUser((prev) => ({ ...prev, ...editForm }));
    } catch (err) {
      setMessage('Error: ' + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleSuspend = async () => {
    if (!suspendReason) return;
    await adminAPI.suspendUser(id, suspendReason);
    setUser((prev) => ({ ...prev, is_suspended: true }));
    setShowSuspend(false);
    setMessage('User suspended');
  };

  const handleUnsuspend = async () => {
    await adminAPI.unsuspendUser(id);
    setUser((prev) => ({ ...prev, is_suspended: false }));
    setMessage('User unsuspended');
  };

  const handleImpersonate = async () => {
    const { data } = await adminAPI.impersonateUser(id);
    // Store impersonation token and redirect to app
    const prevToken = localStorage.getItem('accessToken');
    localStorage.setItem('adminToken', prevToken);
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.removeItem('refreshToken');
    window.location.href = '/dashboard';
  };

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;
  if (!user) return <div className="p-6 text-gray-400">User not found</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link to="/admin/users" className="text-gray-400 hover:text-white text-sm mb-6 inline-flex items-center gap-1">
        ← Back to Users
      </Link>

      {message && (
        <div className={`mt-4 p-3 rounded-lg text-sm border ${message.startsWith('Error') ? 'bg-red-900/30 border-red-800 text-red-400' : 'bg-green-900/30 border-green-800 text-green-400'}`}>
          {message}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6 mt-4">
        {/* Left: Identity */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                {user.first_name?.[0] || user.email?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-white font-semibold">{user.first_name} {user.last_name}</p>
                <p className="text-gray-400 text-sm">{user.email}</p>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              {[
                ['Company', user.company_name],
                ['Phone', user.phone || '—'],
                ['Role', user.role],
                ['Email Verified', user.email_verified ? 'Yes' : 'No'],
                ['Stripe ID', user.stripe_customer_id || '—'],
                ['Joined', new Date(user.created_at).toLocaleDateString()],
                ['Last Login', user.last_login_at ? new Date(user.last_login_at).toLocaleDateString() : 'Never'],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <span className="text-gray-400">{label}</span>
                  <span className="text-white truncate max-w-32">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h3 className="text-white font-medium mb-3 text-sm">Activity</h3>
            <div className="space-y-2">
              {[
                ['Service Areas', user.service_area_count],
                ['Storm Events', user.storm_count],
                ['Ads Generated', user.ad_count],
                ['Campaigns', user.campaign_count],
                ['Total Ad Spend', `$${parseFloat(user.total_spend || 0).toFixed(2)}`],
                ['Total Leads', user.total_leads || 0],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-gray-400">{label}</span>
                  <span className="text-white font-medium">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2">
            <button
              onClick={handleImpersonate}
              className="w-full text-sm bg-blue-900/30 border border-blue-800 text-blue-400 hover:bg-blue-900/50 py-2 rounded-lg transition-colors"
            >
              👤 Login as this user
            </button>
            {user.is_suspended ? (
              <button
                onClick={handleUnsuspend}
                className="w-full text-sm bg-green-900/30 border border-green-800 text-green-400 hover:bg-green-900/50 py-2 rounded-lg transition-colors"
              >
                ✓ Unsuspend Account
              </button>
            ) : (
              <button
                onClick={() => setShowSuspend(true)}
                className="w-full text-sm bg-red-900/30 border border-red-800 text-red-400 hover:bg-red-900/50 py-2 rounded-lg transition-colors"
              >
                🚫 Suspend Account
              </button>
            )}
          </div>
        </div>

        {/* Right: Edit form */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h3 className="text-white font-semibold mb-4">Edit Account</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Subscription Tier</label>
                  <select
                    value={editForm.subscription_tier}
                    onChange={(e) => setEditForm({ ...editForm, subscription_tier: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="starter">Starter ($49.99)</option>
                    <option value="professional">Professional ($99.99)</option>
                    <option value="enterprise">Enterprise ($299)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Subscription Status</label>
                  <select
                    value={editForm.subscription_status}
                    onChange={(e) => setEditForm({ ...editForm, subscription_status: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="trial">Trial</option>
                    <option value="inactive">Inactive</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Admin Notes (internal only)</label>
                <textarea
                  rows={3}
                  value={editForm.admin_notes}
                  onChange={(e) => setEditForm({ ...editForm, admin_notes: e.target.value })}
                  placeholder="Internal notes about this user..."
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg text-sm"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Service areas */}
          {user.service_areas?.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h3 className="text-white font-medium mb-3 text-sm">Service Areas</h3>
              <div className="space-y-2">
                {user.service_areas.map((area) => (
                  <div key={area.id} className="flex justify-between text-sm">
                    <span className="text-gray-300">{area.name}</span>
                    <span className="text-gray-500">{area.state_code} · {area.is_active ? 'Active' : 'Inactive'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connected accounts */}
          {user.connected_accounts?.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h3 className="text-white font-medium mb-3 text-sm">Connected Integrations</h3>
              <div className="space-y-2">
                {user.connected_accounts.map((acc) => (
                  <div key={acc.id} className="flex justify-between text-sm">
                    <span className="text-gray-300 capitalize">{acc.provider}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${acc.is_active ? 'text-green-400 bg-green-900/20' : 'text-gray-500 bg-gray-800'}`}>
                      {acc.is_active ? 'Connected' : 'Inactive'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Suspend modal */}
      {showSuspend && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-white font-bold mb-3">Suspend Account</h3>
            <p className="text-gray-400 text-sm mb-4">This will prevent the user from logging in.</p>
            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason for suspension..."
              className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm mb-4 resize-none"
            />
            <div className="flex gap-3">
              <button onClick={handleSuspend} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-lg text-sm">
                Suspend
              </button>
              <button onClick={() => setShowSuspend(false)} className="flex-1 bg-gray-800 text-gray-300 font-semibold py-2 rounded-lg text-sm">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
