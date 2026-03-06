# StormDetectAI

A SaaS platform that detects hail storms in user-selected service areas, automatically generates targeted Facebook ads with AI-powered copy, publishes them to Meta ads accounts, and tracks performance metrics.

## Tech Stack

- **Backend**: Node.js 18+, Express.js, PostgreSQL, Redis
- **Frontend**: React 18, Tailwind CSS, Recharts
- **AI**: Claude API (claude-opus-4-6) for ad copy generation
- **APIs**: NWS (free), Meta Graph API, Resend, Twilio, Puppeteer + S3

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis (optional, used for caching)
- Docker & Docker Compose (optional)

### With Docker

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys
docker-compose up
```

### Manual Setup

**Backend:**
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your values
node src/config/migrate.js   # Run database migrations
npm run dev
```

**Frontend:**
```bash
cd frontend
npm install
cp .env.example .env
npm start
```

## Environment Variables

See `backend/.env.example` for the full list. Key variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for JWT signing (32+ chars) |
| `ENCRYPTION_KEY` | 32-char key for encrypting user API keys |
| `CLAUDE_API_KEY` | Anthropic Claude API key |
| `META_APP_ID` | Facebook App ID for OAuth |
| `META_APP_SECRET` | Facebook App Secret |
| `AWS_ACCESS_KEY_ID` | AWS credentials for S3 image upload |
| `S3_BUCKET_NAME` | S3 bucket for ad images |
| `RESEND_API_KEY` | Platform Resend key (for welcome emails) |

## Project Structure

```
stormdetectai/
├── backend/
│   ├── src/
│   │   ├── config/         # DB, Redis, encryption
│   │   ├── middleware/     # Auth, error handling, validation
│   │   ├── routes/         # All 32 API endpoints
│   │   ├── services/       # Weather, email, SMS, Facebook, image, ad generation
│   │   ├── jobs/           # Storm detection (15min), metrics sync (1hr)
│   │   └── app.js          # Express app entry point
│   └── migrations/         # PostgreSQL schema
├── frontend/
│   └── src/
│       ├── components/     # Layout
│       ├── context/        # Auth context
│       ├── pages/          # All pages/routes
│       └── services/       # API client
├── docker-compose.yml
└── README.md
```

## API Endpoints (32 total)

| Group | Endpoints |
|---|---|
| Auth | POST /register, /login, /logout, /refresh-token, GET /verify/:token |
| Users | GET/PUT /profile, GET /subscription, PUT /change-password |
| Accounts | GET /, POST /connect, DELETE /:id, GET /meta/oauth-url |
| Service Areas | GET /, POST /, GET/:id, PUT/:id, DELETE/:id, GET/:id/storms |
| Storms | GET /, GET/:id, POST/:id/generate-ad |
| Ads | GET /, GET/:id, POST/:id/generate-image, POST/:id/preview, POST/:id/publish, PUT/:id |
| Campaigns | GET /, GET/:id, POST/:id/pause, POST/:id/resume, POST/:id/activate |
| Metrics | GET /aggregated, GET /by-campaign, GET /by-ad |

## Subscription Tiers

| Plan | Service Areas | Price |
|---|---|---|
| Starter | Up to 5 | $49.99/mo |
| Professional | Up to 25 | $99.99/mo |
| Enterprise | Unlimited | $299+/mo |

## Features

- **Real-time storm detection** via NWS API (free), polled every 15 minutes
- **AI ad generation** using Claude API — generates 3 ad copy variants per storm
- **Dynamic storm images** using Puppeteer — professional Facebook ad creatives
- **Meta integration** — OAuth 2.0, create campaigns, manage budgets, sync metrics
- **Email alerts** via user's own Resend API key
- **SMS alerts** via user's own Twilio account
- **Performance dashboard** with Recharts — impressions, clicks, leads, CPL, ROAS
- **User-owned API keys** — encrypted at rest with AES-256-GCM

## Implementation Phases

- **Phase 1 (Weeks 1-4)**: Auth, service areas, NWS polling, email notifications, dashboard ✅
- **Phase 2 (Weeks 5-8)**: Claude API ad copy, Puppeteer images, ad preview/storage ✅
- **Phase 3 (Weeks 9-12)**: Meta OAuth, campaign publishing, metrics sync, performance dashboard ✅
- **Phase 4 (Weeks 13+)**: A/B testing, SMS, lead capture, historical analytics
