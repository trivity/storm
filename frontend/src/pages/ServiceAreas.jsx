import React, { useState, useEffect } from 'react';
import { serviceAreasAPI } from '../services/api';

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY',
];

function AreaForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || {
    name: '', state_code: '', zip_codes_text: '', cities_text: '',
    center_lat: '', center_lng: '', radius_miles: 25,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const data = {
      name: form.name,
      state_code: form.state_code,
      zip_codes: form.zip_codes_text ? form.zip_codes_text.split(',').map((z) => z.trim()).filter(Boolean) : [],
      cities: form.cities_text ? form.cities_text.split(',').map((c) => c.trim()).filter(Boolean) : [],
      center_lat: form.center_lat ? parseFloat(form.center_lat) : null,
      center_lng: form.center_lng ? parseFloat(form.center_lng) : null,
      radius_miles: parseInt(form.radius_miles),
    };
    onSave(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Area Name *</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Dallas Metro"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">State *</label>
          <select
            required
            value={form.state_code}
            onChange={(e) => setForm({ ...form, state_code: e.target.value })}
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select state</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Radius (miles)</label>
          <input
            type="number"
            min={1}
            max={200}
            value={form.radius_miles}
            onChange={(e) => setForm({ ...form, radius_miles: e.target.value })}
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-300 mb-1.5">ZIP Codes (comma-separated)</label>
          <input
            value={form.zip_codes_text}
            onChange={(e) => setForm({ ...form, zip_codes_text: e.target.value })}
            placeholder="75001, 75002, 75006"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Cities (comma-separated)</label>
          <input
            value={form.cities_text}
            onChange={(e) => setForm({ ...form, cities_text: e.target.value })}
            placeholder="Dallas, Plano, Frisco"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Center Lat (optional)</label>
          <input
            type="number"
            step="any"
            value={form.center_lat}
            onChange={(e) => setForm({ ...form, center_lat: e.target.value })}
            placeholder="32.7767"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Center Lng (optional)</label>
          <input
            type="number"
            step="any"
            value={form.center_lng}
            onChange={(e) => setForm({ ...form, center_lng: e.target.value })}
            placeholder="-96.7970"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg transition-colors"
        >
          Save Area
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-2.5 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function ServiceAreas() {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editArea, setEditArea] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadAreas();
  }, []);

  const loadAreas = () => {
    serviceAreasAPI.list()
      .then(({ data }) => setAreas(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const handleSave = async (data) => {
    setError('');
    try {
      if (editArea) {
        await serviceAreasAPI.update(editArea.id, data);
      } else {
        await serviceAreasAPI.create(data);
      }
      setShowForm(false);
      setEditArea(null);
      loadAreas();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save service area');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this service area?')) return;
    await serviceAreasAPI.delete(id);
    loadAreas();
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Service Areas</h1>
          <p className="text-gray-400 text-sm mt-1">{areas.length} areas being monitored</p>
        </div>
        {!showForm && (
          <button
            onClick={() => { setShowForm(true); setEditArea(null); }}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
          >
            + Add Service Area
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/30 border border-red-800 text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
          <h2 className="text-white font-semibold mb-4">{editArea ? 'Edit Service Area' : 'Add Service Area'}</h2>
          <AreaForm
            initial={editArea ? {
              ...editArea,
              zip_codes_text: editArea.zip_codes?.join(', ') || '',
              cities_text: editArea.cities?.join(', ') || '',
            } : null}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditArea(null); }}
          />
        </div>
      )}

      {loading ? (
        <div className="text-center text-gray-500 py-12">Loading...</div>
      ) : areas.length === 0 && !showForm ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-4xl mb-3">📍</p>
          <p className="text-lg font-medium text-gray-400">No service areas yet</p>
          <p className="text-sm mt-2 mb-6">Add your first service area to start detecting storms</p>
          <button
            onClick={() => setShowForm(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
          >
            Add Service Area
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {areas.map((area) => (
            <div key={area.id} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-white font-semibold">{area.name}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${area.is_active ? 'bg-green-900/30 text-green-400' : 'bg-gray-700 text-gray-500'}`}>
                      {area.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm mt-1">
                    {area.state_code} · {area.radius_miles}mi radius
                    {area.cities?.length > 0 && ` · ${area.cities.slice(0, 3).join(', ')}`}
                  </p>
                  <div className="flex gap-4 mt-3 text-xs text-gray-500">
                    <span>{area.total_storm_events || 0} total storms</span>
                    <span>{area.recent_storms || 0} in last 30 days</span>
                    {area.zip_codes?.length > 0 && <span>{area.zip_codes.length} ZIP codes</span>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setEditArea(area); setShowForm(true); }}
                    className="text-gray-400 hover:text-white text-sm px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(area.id)}
                    className="text-red-400 hover:text-red-300 text-sm px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
