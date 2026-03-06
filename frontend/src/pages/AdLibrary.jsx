import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { adsAPI } from '../services/api';

function AdCard({ ad }) {
  const statusStyles = {
    draft: 'bg-gray-700 text-gray-400',
    published: 'bg-green-900/40 text-green-400',
    paused: 'bg-yellow-900/40 text-yellow-400',
    archived: 'bg-gray-700 text-gray-500',
  };

  return (
    <Link
      to={`/dashboard/ads/${ad.id}`}
      className="block bg-gray-900 border border-gray-800 rounded-xl overflow-hidden hover:border-gray-700 transition-colors"
    >
      {ad.image_url ? (
        <img src={ad.image_url} alt={ad.headline} className="w-full h-40 object-cover" />
      ) : (
        <div className="w-full h-40 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
          <span className="text-3xl">📢</span>
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-white font-semibold text-sm leading-tight">{ad.headline}</h3>
          <span className={`shrink-0 px-2 py-0.5 rounded text-xs ${statusStyles[ad.status] || statusStyles.draft}`}>
            {ad.status}
          </span>
        </div>
        <p className="text-gray-400 text-xs line-clamp-2 mb-3">{ad.primary_text}</p>
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{ad.event_type ? `${ad.event_type} storm` : 'Manual'}</span>
          <span>{new Date(ad.created_at).toLocaleDateString()}</span>
        </div>
      </div>
    </Link>
  );
}

export function AdList() {
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adsAPI.list({ limit: 50 })
      .then(({ data }) => setAds(data.ads || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-white text-2xl font-bold">Ad Library</h1>
        <p className="text-gray-400 text-sm mt-1">{ads.length} ads generated</p>
      </div>

      {loading ? (
        <div className="text-center text-gray-500 py-12">Loading...</div>
      ) : ads.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-4xl mb-3">📢</p>
          <p className="text-lg font-medium text-gray-400">No ads yet</p>
          <p className="text-sm mt-2">Go to a storm event and click "Generate Facebook Ad"</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {ads.map((ad) => <AdCard key={ad.id} ad={ad} />)}
        </div>
      )}
    </div>
  );
}

export function AdDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [publishForm, setPublishForm] = useState({ dailyBudget: 10, destinationUrl: '' });
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [error, setError] = useState('');
  const [activeVariant, setActiveVariant] = useState(0);

  useEffect(() => {
    adsAPI.get(id)
      .then(({ data }) => setAd(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleGenerateImage = async () => {
    setGeneratingImage(true);
    try {
      const { data } = await adsAPI.generateImage(id);
      setAd((prev) => ({ ...prev, image_url: data.imageUrl }));
    } catch (err) {
      setError('Failed to generate image: ' + (err.response?.data?.error || err.message));
    } finally {
      setGeneratingImage(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setError('');
    try {
      const { data: campaign } = await adsAPI.publish(id, publishForm);
      setShowPublishModal(false);
      navigate(`/dashboard/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to publish ad');
    } finally {
      setPublishing(false);
    }
  };

  const handleSelectVariant = async (index) => {
    const variants = ad.ad_variants || [];
    if (!variants[index]) return;
    const variant = variants[index];
    await adsAPI.update(id, {
      headline: variant.headline,
      primary_text: variant.primary_text,
      description: variant.description,
      call_to_action: variant.call_to_action,
    });
    setAd((prev) => ({ ...prev, ...variant }));
    setActiveVariant(index);
  };

  if (loading) return <div className="p-6 text-gray-400">Loading...</div>;
  if (!ad) return <div className="p-6 text-gray-400">Ad not found</div>;

  const variants = ad.ad_variants || [];

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <Link to="/dashboard/ads" className="text-gray-400 hover:text-white text-sm mb-6 inline-flex items-center gap-1">
        ← Back to Ad Library
      </Link>

      {error && (
        <div className="mt-4 p-3 bg-red-900/30 border border-red-800 text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6 mt-4">
        {/* Left: Ad preview */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            {ad.image_url ? (
              <img src={ad.image_url} alt={ad.headline} className="w-full aspect-video object-cover" />
            ) : (
              <div className="w-full aspect-video bg-gray-800 flex flex-col items-center justify-center gap-3">
                <span className="text-4xl">🖼️</span>
                <button
                  onClick={handleGenerateImage}
                  disabled={generatingImage}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg"
                >
                  {generatingImage ? 'Generating...' : 'Generate Storm Image'}
                </button>
              </div>
            )}
            <div className="p-4">
              <p className="text-xs text-gray-500 mb-2">SPONSORED · {ad.service_area_name}</p>
              <h3 className="text-white font-bold text-lg">{ad.headline}</h3>
              <p className="text-gray-300 text-sm mt-2 leading-relaxed">{ad.primary_text}</p>
              <p className="text-gray-400 text-xs mt-2">{ad.description}</p>
              <button className="mt-3 text-sm bg-blue-600 text-white px-4 py-1.5 rounded">
                {ad.call_to_action?.replace(/_/g, ' ')}
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            {ad.status === 'draft' && (
              <button
                onClick={() => setShowPublishModal(true)}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
              >
                Publish to Facebook
              </button>
            )}
            {ad.image_url && (
              <button
                onClick={handleGenerateImage}
                disabled={generatingImage}
                className="flex-1 bg-gray-800 hover:bg-gray-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
              >
                {generatingImage ? 'Regenerating...' : 'Regenerate Image'}
              </button>
            )}
          </div>
        </div>

        {/* Right: Variants */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4">Ad Copy Variants</h2>
            <div className="space-y-3">
              {variants.map((variant, i) => (
                <div
                  key={i}
                  onClick={() => handleSelectVariant(i)}
                  className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                    i === activeVariant
                      ? 'border-blue-600 bg-blue-600/10'
                      : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="text-white font-medium text-sm">{variant.headline}</p>
                    {i === activeVariant && (
                      <span className="text-blue-400 text-xs font-medium">Active</span>
                    )}
                  </div>
                  <p className="text-gray-400 text-xs line-clamp-2">{variant.primary_text}</p>
                  {variant.key_message && (
                    <p className="text-gray-500 text-xs mt-2 italic">{variant.key_message}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {ad.target_audience && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h2 className="text-white font-semibold mb-3">Target Audience</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Age range</span>
                  <span className="text-white">{ad.target_audience.age_min}–{ad.target_audience.age_max}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Radius</span>
                  <span className="text-white">{ad.target_audience.radius_miles} miles</span>
                </div>
                {ad.target_audience.interests && (
                  <div>
                    <p className="text-gray-400 mb-1">Interests</p>
                    <div className="flex flex-wrap gap-1">
                      {ad.target_audience.interests.map((interest) => (
                        <span key={interest} className="px-2 py-0.5 bg-gray-800 rounded text-xs text-gray-300">
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Publish Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-white text-lg font-bold mb-4">Publish to Facebook</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Daily Budget ($)</label>
                <input
                  type="number"
                  min={1}
                  value={publishForm.dailyBudget}
                  onChange={(e) => setPublishForm({ ...publishForm, dailyBudget: parseFloat(e.target.value) })}
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Destination URL</label>
                <input
                  type="url"
                  value={publishForm.destinationUrl}
                  onChange={(e) => setPublishForm({ ...publishForm, destinationUrl: e.target.value })}
                  placeholder="https://yourwebsite.com/free-inspection"
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5"
                />
              </div>
            </div>
            {error && (
              <div className="mt-3 p-3 bg-red-900/30 border border-red-800 text-red-400 rounded-lg text-sm">
                {error}
              </div>
            )}
            <div className="flex gap-3 mt-6">
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg"
              >
                {publishing ? 'Publishing...' : 'Publish Campaign'}
              </button>
              <button
                onClick={() => setShowPublishModal(false)}
                className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-2.5 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
