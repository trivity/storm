import React, { useState, useEffect } from 'react';
import { adminAPI } from '../../services/api';

const ACTION_COLORS = {
  update_user:     'text-blue-400',
  suspend_user:    'text-red-400',
  unsuspend_user:  'text-green-400',
  delete_user:     'text-red-500',
  impersonate_user:'text-yellow-400',
  update_settings: 'text-purple-400',
  update_setting:  'text-purple-400',
  view_secret:     'text-orange-400',
};

export default function AdminActivity() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getActivityLog({ limit: 100 })
      .then(({ data }) => setLogs(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Activity Log</h1>
        <p className="text-gray-400 text-sm mt-1">All admin actions, last 100 entries</p>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading...</div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-gray-500">No activity yet</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3 hover:bg-gray-800/30 flex items-start gap-4">
                <div className="shrink-0 w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center text-sm">
                  {log.target_type === 'user' ? '👤' : '⚙️'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white text-sm font-medium">
                      {log.first_name} {log.last_name}
                    </span>
                    <span className="text-gray-500 text-xs">{log.admin_email}</span>
                    <span className={`text-xs font-mono ${ACTION_COLORS[log.action] || 'text-gray-400'}`}>
                      {log.action}
                    </span>
                  </div>
                  {log.details && (
                    <p className="text-gray-500 text-xs mt-0.5 truncate">
                      {typeof log.details === 'object'
                        ? JSON.stringify(log.details).slice(0, 120)
                        : String(log.details)}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-gray-500 text-xs">{new Date(log.created_at).toLocaleString()}</p>
                  {log.ip_address && (
                    <p className="text-gray-600 text-xs">{log.ip_address}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
