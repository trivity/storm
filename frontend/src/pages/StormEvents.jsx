import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { stormsAPI } from '../services/api';

const SEVERITY_STYLES = {
  extreme: 'bg-red-900/40 text-red-400 border-red-800',
  severe: 'bg-orange-900/40 text-orange-400 border-orange-800',
  moderate: 'bg-yellow-900/40 text-yellow-400 border-yellow-800',
  minor: 'bg-gray-700 text-gray-400 border-gray-600',
};

function StormCard({ storm }) {
  return (
    <Link
      to={`/dashboard/storms/${storm.id}`}
      className="block bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-white font-semibold">{storm.location_name || 'Unknown Location'}</h3>
          <p className="text-gray-400 text-sm mt-0.5">{storm.service_area_name} · {storm.state_code}</p>
        </div>
        <span className={`px-2 py-1 rounded border text-xs font-semibold ${SEVERITY_STYLES[storm.severity] || SEVERITY_STYLES.minor}`}>
          {storm.severity?.toUpperCase()}
        </span>
      </div>

      <div className="flex items-center gap-4 text-sm">
        <span className="text-gray-300 capitalize">{storm.event_type}</span>
        {storm.hail_size_inches && (
          <span className="text-blue-400">{storm.hail_size_inches}" hail</span>
        )}
        {storm.wind_speed_mph && (
          <span className="text-blue-400">{storm.wind_speed_mph} mph</span>
        )}
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-800">
        <span className="text-gray-500 text-xs">
          {new Date(storm.event_start).toLocaleString()}
        </span>
        <div className="flex gap-2">
          {storm.notification_sent && (
            <span className="text-xs text-green-400">✓ Notified</span>
          )}
          {storm.ad_generated && (
            <span className="text-xs text-blue-400">✓ Ad created</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function StormList() {
  const [storms, setStorms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    stormsAPI.list({ limit: 50 })
      .then(({ data }) => setStorms(data.storms || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = filter
    ? storms.filter((s) => s.event_type === filter)
    : storms;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Storm Events</h1>
          <p className="text-gray-400 text-sm mt-1">{storms.length} total events detected</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-gray-800 border border-gray-700 text-gray-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All types</option>
          <option value="hail">Hail</option>
          <option value="wind">Wind</option>
          <option value="tornado">Tornado</option>
          <option value="flood">Flood</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center text-gray-500 py-12">Loading storms...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-4xl mb-3">⛈️</p>
          <p className="text-lg font-medium text-gray-400">No storm events yet</p>
          <p className="text-sm mt-2">We're monitoring your service areas 24/7</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((storm) => (
            <StormCard key={storm.id} storm={storm} />
          ))}
        </div>
      )}
    </div>
  );
}

export function StormDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [storm, setStorm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    stormsAPI.get(id)
      .then(({ data }) => setStorm(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleGenerateAd = async () => {
    setGenerating(true);
    setError('');
    try {
      const { data: ad } = await stormsAPI.generateAd(id, { tone: 'urgent', numVariants: 3 });
      navigate(`/dashboard/ads/${ad.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate ad');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;
  if (!storm) return <div className="p-6 text-gray-400">Storm not found</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link to="/dashboard/storms" className="text-gray-400 hover:text-white text-sm mb-6 inline-flex items-center gap-1">
        ← Back to storms
      </Link>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mt-4">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-white text-xl font-bold">{storm.location_name || 'Storm Event'}</h1>
            <p className="text-gray-400">{storm.service_area_name} · {storm.state_code}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-semibold border ${SEVERITY_STYLES[storm.severity] || SEVERITY_STYLES.minor}`}>
            {storm.severity}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          {[
            ['Event Type', storm.event_type],
            ['Date', new Date(storm.event_start).toLocaleString()],
            storm.hail_size_inches && ['Hail Size', `${storm.hail_size_inches} inches`],
            storm.wind_speed_mph && ['Wind Speed', `${storm.wind_speed_mph} mph`],
          ].filter(Boolean).map(([label, value]) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3">
              <p className="text-gray-400 text-xs">{label}</p>
              <p className="text-white font-medium mt-1 capitalize">{value}</p>
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/30 border border-red-800 text-red-400 rounded-lg text-sm">
            {error}
          </div>
        )}

        {!storm.ad_generated ? (
          <button
            onClick={handleGenerateAd}
            disabled={generating}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {generating ? '✨ Generating Ad with Claude AI...' : '✨ Generate Facebook Ad'}
          </button>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-green-900/20 border border-green-800 text-green-400 rounded-lg text-sm text-center">
              ✓ Ad generated for this storm
            </div>
            {storm.ads && storm.ads.map((ad) => (
              <Link
                key={ad.id}
                to={`/dashboard/ads/${ad.id}`}
                className="block p-3 bg-gray-800 rounded-lg hover:bg-gray-750 transition-colors"
              >
                <p className="text-white text-sm font-medium">{ad.headline}</p>
                <p className="text-gray-400 text-xs mt-1 capitalize">{ad.status}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
