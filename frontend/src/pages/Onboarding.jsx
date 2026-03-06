import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { serviceAreasAPI } from '../services/api';

const STEPS = [
  { id: 1, title: 'Welcome', icon: '⚡' },
  { id: 2, title: 'Service Area', icon: '📍' },
  { id: 3, title: 'Notifications', icon: '🔔' },
  { id: 4, title: 'Ready!', icon: '🚀' },
];

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [areaForm, setAreaForm] = useState({
    name: '', state_code: '', zip_codes_text: '', cities_text: '', radius_miles: 25,
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleAreaSave = async () => {
    setLoading(true);
    try {
      await serviceAreasAPI.create({
        name: areaForm.name,
        state_code: areaForm.state_code,
        zip_codes: areaForm.zip_codes_text.split(',').map((z) => z.trim()).filter(Boolean),
        cities: areaForm.cities_text.split(',').map((c) => c.trim()).filter(Boolean),
        radius_miles: parseInt(areaForm.radius_miles),
      });
      setStep(3);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="text-center">
            <div className="text-6xl mb-4">⚡</div>
            <h2 className="text-white text-2xl font-bold mb-3">Welcome to StormDetectAI</h2>
            <p className="text-gray-400 text-lg mb-6 max-w-lg mx-auto">
              We'll detect hail storms in your service areas and automatically generate Facebook ads
              to reach affected homeowners — within minutes of a storm.
            </p>
            <div className="grid grid-cols-3 gap-4 mb-8 max-w-lg mx-auto">
              {[
                ['⛈️', 'Real-time Detection', 'NWS monitoring every 15 min'],
                ['✨', 'AI Ad Copy', 'Claude generates targeted ads instantly'],
                ['📊', 'Track ROI', 'See leads, spend, and performance'],
              ].map(([icon, title, desc]) => (
                <div key={title} className="bg-gray-800 rounded-xl p-4">
                  <div className="text-2xl mb-2">{icon}</div>
                  <p className="text-white text-sm font-medium">{title}</p>
                  <p className="text-gray-400 text-xs mt-1">{desc}</p>
                </div>
              ))}
            </div>
            <button
              onClick={() => setStep(2)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-lg text-lg transition-colors"
            >
              Let's Get Started →
            </button>
          </div>
        );

      case 2:
        return (
          <div className="max-w-md mx-auto">
            <h2 className="text-white text-2xl font-bold mb-2">Add Your First Service Area</h2>
            <p className="text-gray-400 mb-6">Define where you want to monitor for storm activity</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Area Name *</label>
                <input
                  value={areaForm.name}
                  onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })}
                  placeholder="e.g. Dallas Metro"
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">State *</label>
                <input
                  value={areaForm.state_code}
                  onChange={(e) => setAreaForm({ ...areaForm, state_code: e.target.value.toUpperCase().slice(0, 2) })}
                  placeholder="TX"
                  maxLength={2}
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Cities (comma-separated)</label>
                <input
                  value={areaForm.cities_text}
                  onChange={(e) => setAreaForm({ ...areaForm, cities_text: e.target.value })}
                  placeholder="Dallas, Plano, Frisco, McKinney"
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Monitoring Radius: {areaForm.radius_miles} miles</label>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={areaForm.radius_miles}
                  onChange={(e) => setAreaForm({ ...areaForm, radius_miles: e.target.value })}
                  className="w-full accent-blue-600"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleAreaSave}
                  disabled={!areaForm.name || !areaForm.state_code || loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg"
                >
                  {loading ? 'Saving...' : 'Save & Continue →'}
                </button>
                <button
                  onClick={() => setStep(3)}
                  className="text-gray-400 hover:text-white px-4 py-2.5 text-sm"
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="max-w-md mx-auto text-center">
            <div className="text-5xl mb-4">🔔</div>
            <h2 className="text-white text-2xl font-bold mb-3">Set Up Notifications</h2>
            <p className="text-gray-400 mb-8">Get alerted instantly when a storm hits your service area</p>
            <div className="space-y-3 text-left mb-8">
              {[
                ['📧', 'Email Alerts', 'Connect Resend API key in Integrations', '/dashboard/accounts'],
                ['📱', 'SMS Alerts', 'Connect Twilio in Integrations', '/dashboard/accounts'],
              ].map(([icon, title, desc]) => (
                <div key={title} className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex items-center gap-3">
                  <span className="text-2xl">{icon}</span>
                  <div>
                    <p className="text-white font-medium">{title}</p>
                    <p className="text-gray-400 text-sm">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setStep(4)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
            >
              Continue →
            </button>
          </div>
        );

      case 4:
        return (
          <div className="text-center">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-white text-2xl font-bold mb-3">You're All Set!</h2>
            <p className="text-gray-400 text-lg mb-8 max-w-md mx-auto">
              StormDetectAI is now monitoring your service areas. The next time a hail storm hits, you'll know immediately.
            </p>
            <div className="flex flex-col gap-3 max-w-xs mx-auto">
              <button
                onClick={() => navigate('/dashboard')}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
              >
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate('/dashboard/accounts')}
                className="bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-3 rounded-lg"
              >
                Connect API Keys
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl">
        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-10">
          {STEPS.map((s, i) => (
            <React.Fragment key={s.id}>
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                step === s.id ? 'bg-blue-600 text-white' :
                step > s.id ? 'bg-green-900/40 text-green-400' :
                'bg-gray-800 text-gray-500'
              }`}>
                <span>{s.icon}</span>
                <span>{s.title}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-px w-6 ${step > s.id ? 'bg-green-600' : 'bg-gray-700'}`} />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8">
          {renderStep()}
        </div>
      </div>
    </div>
  );
}
