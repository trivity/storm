import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const FEATURES = [
  {
    icon: '⛈️',
    title: 'Real-Time Storm Detection',
    desc: 'We poll the National Weather Service every 15 minutes across all your service areas. The moment hail hits — you know.',
  },
  {
    icon: '✨',
    title: 'AI-Generated Ad Copy',
    desc: 'Claude AI crafts 3 targeted Facebook ad variants per storm, referencing the hail size, date, and affected neighborhoods.',
  },
  {
    icon: '📘',
    title: 'Auto-Publish to Facebook',
    desc: 'Connect your Meta Ads account and publish campaigns in one click. Targeting homeowners in the exact storm footprint.',
  },
  {
    icon: '🗺️',
    title: 'Automated Storm Images',
    desc: 'Every ad gets a professional storm overlay image generated automatically — no design work needed.',
  },
  {
    icon: '📊',
    title: 'Lead & ROI Tracking',
    desc: 'Track impressions, clicks, leads, and cost-per-lead across all your campaigns in one dashboard.',
  },
  {
    icon: '🔔',
    title: 'Instant Notifications',
    desc: 'Email and SMS alerts the moment a storm event hits your territory — using your own Resend and Twilio keys.',
  },
];

const PRICING = [
  {
    name: 'Starter',
    price: 49,
    period: '/mo',
    areas: 5,
    color: 'border-gray-700',
    badge: null,
    features: [
      'Up to 5 service areas',
      'NWS storm detection',
      'AI ad copy generation',
      'Facebook ad publishing',
      'Email notifications',
      'Performance dashboard',
    ],
  },
  {
    name: 'Professional',
    price: 99,
    period: '/mo',
    areas: 25,
    color: 'border-blue-600',
    badge: 'Most Popular',
    features: [
      'Up to 25 service areas',
      'Everything in Starter',
      'SMS notifications',
      'Advanced storm images',
      'A/B ad variant testing',
      'Priority support',
    ],
  },
  {
    name: 'Enterprise',
    price: 299,
    period: '/mo',
    areas: '∞',
    color: 'border-orange-600',
    badge: 'Best Value',
    features: [
      'Unlimited service areas',
      'Everything in Professional',
      'White-label option',
      'API access',
      'Dedicated account manager',
      'Custom integrations',
    ],
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Add Your Service Areas', desc: 'Enter the ZIP codes, cities, or radius around your roofing territory. We monitor them 24/7.' },
  { step: '02', title: 'Storm Hits — We Alert You', desc: 'NWS detects hail in your area. Within 15 minutes you get an email or SMS with full storm details.' },
  { step: '03', title: 'AI Generates Your Ad', desc: 'Click "Generate Ad" and Claude AI writes compelling Facebook ad copy referencing the exact storm event.' },
  { step: '04', title: 'Publish & Get Leads', desc: 'Preview the ad, set your budget, and publish directly to Meta. Watch leads roll in from affected homeowners.' },
];

const TESTIMONIALS = [
  { name: 'Mike R.', company: 'Summit Roofing, TX', quote: 'We published an ad 22 minutes after a hail storm. Got 14 leads that week. Game-changer.', stars: 5 },
  { name: 'Sarah K.', company: 'Apex Restoration, CO', quote: "The AI copy is better than what we were writing manually. Every ad mentions the actual storm. Conversions are up 3x.", stars: 5 },
  { name: 'Dave M.', company: 'ProRoof, OK', quote: "I was skeptical about AI ads but after the first storm we made our monthly subscription back in the first campaign.", stars: 5 },
];

function NavBar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-gray-950/90 backdrop-blur border-b border-gray-800">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-sm">⚡</div>
          <span className="text-white font-bold text-lg">StormDetectAI</span>
        </div>
        <div className="hidden md:flex items-center gap-8">
          {['Features', 'How It Works', 'Pricing', 'Testimonials'].map((label) => (
            <a
              key={label}
              href={`#${label.toLowerCase().replace(/ /g, '-')}`}
              className="text-gray-400 hover:text-white text-sm transition-colors"
            >
              {label}
            </a>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-3">
          <Link to="/login" className="text-gray-300 hover:text-white text-sm transition-colors">
            Sign In
          </Link>
          <Link
            to="/register"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Start Free Trial
          </Link>
        </div>
        <button
          onClick={() => setMobileOpen((o) => !o)}
          className="md:hidden text-gray-400 hover:text-white"
        >
          {mobileOpen ? '✕' : '☰'}
        </button>
      </div>
      {mobileOpen && (
        <div className="md:hidden bg-gray-900 border-t border-gray-800 px-6 py-4 space-y-3">
          {['Features', 'How It Works', 'Pricing'].map((label) => (
            <a key={label} href={`#${label.toLowerCase().replace(/ /g, '-')}`} className="block text-gray-400 hover:text-white text-sm" onClick={() => setMobileOpen(false)}>
              {label}
            </a>
          ))}
          <Link to="/login" className="block text-gray-400 hover:text-white text-sm">Sign In</Link>
          <Link to="/register" className="block bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-lg text-center">Start Free Trial</Link>
        </div>
      )}
    </nav>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <NavBar />

      {/* Hero */}
      <section className="pt-32 pb-20 px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-radial from-blue-900/20 via-transparent to-transparent" />
        <div className="relative max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-blue-900/30 border border-blue-700/50 text-blue-300 text-sm px-4 py-1.5 rounded-full mb-6">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            Live storm monitoring across the US
          </div>
          <h1 className="text-5xl md:text-6xl font-black leading-tight mb-6 bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
            Hail Hits.
            <br />
            Your Ad Runs
            <br />
            <span className="text-blue-400">in 15 Minutes.</span>
          </h1>
          <p className="text-gray-400 text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            StormDetectAI monitors NWS alerts 24/7, generates AI-powered Facebook ads the moment hail lands in your territory, and publishes them automatically to reach affected homeowners first.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => navigate('/register')}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-4 rounded-xl text-lg transition-colors shadow-lg shadow-blue-900/30"
            >
              Start 14-Day Free Trial →
            </button>
            <a
              href="#how-it-works"
              className="bg-gray-800 hover:bg-gray-700 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-colors"
            >
              See How It Works
            </a>
          </div>
          <p className="text-gray-500 text-sm mt-4">No credit card required · 14 days free · Cancel anytime</p>
        </div>
      </section>

      {/* Social proof bar */}
      <div className="bg-gray-900 border-y border-gray-800 py-5">
        <div className="max-w-4xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              ['500+', 'Roofing companies'],
              ['< 15 min', 'Storm to ad live'],
              ['3.2x', 'Avg lead increase'],
              ['$28', 'Avg cost per lead'],
            ].map(([val, label]) => (
              <div key={label}>
                <p className="text-white text-2xl font-black">{val}</p>
                <p className="text-gray-400 text-xs mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Features */}
      <section id="features" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-white text-4xl font-black mb-3">Everything You Need</h2>
            <p className="text-gray-400 text-lg">From detection to lead capture — fully automated.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-blue-800 transition-colors">
                <div className="w-12 h-12 bg-blue-600/20 rounded-xl flex items-center justify-center text-2xl mb-4">
                  {f.icon}
                </div>
                <h3 className="text-white font-bold text-lg mb-2">{f.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 px-6 bg-gray-900/50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-white text-4xl font-black mb-3">How It Works</h2>
            <p className="text-gray-400 text-lg">Set up in minutes. Campaigns running in under an hour.</p>
          </div>
          <div className="space-y-6">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={step.step} className="flex gap-6 items-start">
                <div className="shrink-0 w-14 h-14 bg-blue-600/20 border border-blue-700/50 rounded-2xl flex items-center justify-center">
                  <span className="text-blue-400 font-black text-lg">{step.step}</span>
                </div>
                <div className={`flex-1 pb-6 ${i < HOW_IT_WORKS.length - 1 ? 'border-b border-gray-800' : ''}`}>
                  <h3 className="text-white font-bold text-xl mb-2">{step.title}</h3>
                  <p className="text-gray-400 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-white text-4xl font-black mb-3">Simple, Transparent Pricing</h2>
            <p className="text-gray-400 text-lg">Priced by the number of service areas you monitor.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {PRICING.map((plan) => (
              <div
                key={plan.name}
                className={`bg-gray-900 border-2 ${plan.color} rounded-2xl p-7 relative flex flex-col`}
              >
                {plan.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                    {plan.badge}
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="text-white font-bold text-xl mb-1">{plan.name}</h3>
                  <div className="flex items-end gap-1">
                    <span className="text-white text-4xl font-black">${plan.price}</span>
                    <span className="text-gray-400 text-sm pb-1">{plan.period}</span>
                  </div>
                  <p className="text-gray-400 text-sm mt-1">
                    {typeof plan.areas === 'number' ? `Up to ${plan.areas}` : plan.areas} service areas
                  </p>
                </div>
                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-gray-300">
                      <span className="text-green-400">✓</span> {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`block text-center font-semibold py-3 rounded-xl transition-colors ${
                    plan.badge
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-gray-800 hover:bg-gray-700 text-white'
                  }`}
                >
                  Start Free Trial
                </Link>
              </div>
            ))}
          </div>
          <p className="text-center text-gray-500 text-sm mt-6">
            All plans include a 14-day free trial. No credit card required.
          </p>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="py-20 px-6 bg-gray-900/50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-white text-4xl font-black mb-3">Roofers Love It</h2>
            <p className="text-gray-400 text-lg">Real results from real roofing companies.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <div className="flex gap-0.5 mb-4">
                  {Array(t.stars).fill(0).map((_, i) => (
                    <span key={i} className="text-yellow-400">★</span>
                  ))}
                </div>
                <p className="text-gray-300 text-sm leading-relaxed mb-5">"{t.quote}"</p>
                <div>
                  <p className="text-white font-semibold text-sm">{t.name}</p>
                  <p className="text-gray-500 text-xs">{t.company}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 text-center">
        <div className="max-w-2xl mx-auto">
          <div className="text-6xl mb-6">⚡</div>
          <h2 className="text-white text-4xl font-black mb-4">
            Beat Your Competition to Every Storm
          </h2>
          <p className="text-gray-400 text-lg mb-8">
            While other roofers are manually writing ads days after a storm, your campaign is already running.
            Start your free trial today.
          </p>
          <button
            onClick={() => navigate('/register')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-10 py-4 rounded-xl text-lg transition-colors shadow-lg shadow-blue-900/30"
          >
            Start Free Trial — No Card Required
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-10 px-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center text-xs">⚡</div>
            <span className="text-gray-400 text-sm font-medium">StormDetectAI</span>
          </div>
          <div className="flex gap-6 text-gray-500 text-sm">
            <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-white transition-colors">Register</Link>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
          </div>
          <p className="text-gray-600 text-xs">© {new Date().getFullYear()} StormDetectAI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
