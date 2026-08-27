# Deploying StormDetectAI to Vercel

The repo deploys as **two Vercel projects** from this one repository, because the
frontend is a static bundle and the API is a serverless function.

| Project | Root directory | Framework |
| --- | --- | --- |
| `stormdetectai` (web) | `frontend` | Create React App |
| `stormdetect-api` (API) | `backend` | Other |

## 1. Provision a Postgres database

Vercel functions cannot reach a database on your own machine. Create a hosted
Postgres (Vercel Postgres, Neon, or Supabase all work) and run the migrations
against it:

```bash
cd backend
DATABASE_URL='postgresql://…' npm run migrate
```

## 2. Deploy the API project

Root directory `backend`. `backend/vercel.json` already routes every path to
`api/index.js` and registers the cron schedules.

Required environment variables:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Hosted Postgres connection string |
| `JWT_SECRET` | Long random string |
| `ENCRYPTION_KEY` | **Exactly 32 characters** — decrypts stored user API keys |
| `CRON_SECRET` | Random string; authorizes the cron endpoints |
| `FRONTEND_URL` | The web project's URL — this is the CORS allowlist |
| `CLAUDE_API_KEY` | Platform fallback when a user has not added their own |
| `META_APP_ID` / `META_APP_SECRET` | Facebook ad publishing |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` / `S3_BUCKET_NAME` | Ad image storage |
| `RESEND_API_KEY` / `PLATFORM_EMAIL_FROM` | Platform email |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Billing |

`ENCRYPTION_KEY` must match whatever encrypted the rows already in
`connected_accounts` — changing it makes every stored key undecryptable.

## 3. Deploy the web project

Root directory `frontend`. Set one environment variable:

```
REACT_APP_API_URL = https://<your-api-project>.vercel.app/api
```

CRA inlines env vars **at build time**, so changing this requires a redeploy,
not just a restart. `frontend/vercel.json` rewrites all paths to `index.html` so
client-side routes like `/dashboard/storms/123` survive a hard refresh.

Then set `FRONTEND_URL` on the API project to this project's URL and redeploy the
API, or CORS will reject the browser's requests.

## Background jobs

Locally and in Docker, `src/server.js` runs storm detection every 15 minutes and
metrics sync hourly via `node-cron`. Serverless functions only live for the
length of a request, so in-process cron never fires there. On Vercel the same
work runs through `/api/cron/storm-detection` and `/api/cron/metrics-sync`,
called on the schedule in `backend/vercel.json` and authorized with
`Authorization: Bearer $CRON_SECRET`.

Vercel Cron is limited to **one invocation per day on the Hobby plan**, so the
15-minute detection cadence needs a Pro plan or an external scheduler hitting
those same endpoints.

## Known limitation: storm image generation

`POST /api/ads/:id/generate-image` renders its image with Puppeteer, which needs
a real Chrome binary. That does not exist on Vercel's serverless runtime, so the
endpoint returns HTTP 501 with an explanatory message there; every other
endpoint works. The rest of the app is unaffected — ads simply have no generated
image until you either:

- run the API from the provided `backend/Dockerfile` (it installs Chromium and
  sets `PUPPETEER_EXECUTABLE_PATH`) on a container host, or
- swap `puppeteer` for `puppeteer-core` + `@sparticuz/chromium`, which packages a
  Chromium build small enough for a serverless bundle.
