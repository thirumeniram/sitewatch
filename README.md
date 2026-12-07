# sitewatch

Uptime monitor with alert emails, a public status page and AI-written incident summaries.

- Add up to 5 websites. Each is checked every 1, 5 or 15 minutes.
- Two failed checks in a row open an incident; the first good check closes it.
- You get an email when a site goes down and when it comes back.
- A public status page at `/status/<your-slug>` shows the sites you mark public, with 90-day uptime and 30 day bars.
- When an incident closes, Claude writes a short plain-English summary of the outage.

## Stack

| Part | Tech |
|---|---|
| Backend | Node 22, Express, TypeScript (strict), Prisma 7, Joi, winston |
| Database and login | Supabase Postgres and Supabase Auth |
| Email | Resend |
| AI | Anthropic Claude Haiku 4.5 (`@anthropic-ai/sdk`) |
| Frontend | Vite, React 18, TypeScript, Bootstrap 5, Formik + Yup, Chart.js |
| Hosting | Render (backend), Vercel (frontend), cron-job.org (scheduler) |

## How it works

1. An outside cron service calls `POST /api/v1/internal/check/run` every minute with a secret header.
2. One SQL statement claims the websites that are due (`FOR UPDATE SKIP LOCKED`), so overlapping runs never check the same site twice.
3. Each site is pinged with a 10-second timeout. Private and local addresses are refused at both the form and the DNS step (SSRF protection).
4. Checks, status changes and incidents are saved in one transaction.
5. Alert emails and AI summaries are claimed before they are sent, so they are never sent twice.
6. `POST /api/v1/internal/check/rollup`, called hourly, folds raw checks into hourly rows. Raw checks are kept 7 days, hourly rows 90 days.

## Run it locally

Backend:

```
cd backend
cp src/pre-start/env/example.env src/pre-start/env/development.env   # fill in the values
npm install
npx prisma migrate deploy
npm start          # http://localhost:8080
```

Frontend:

```
cd frontend
cp .env.example .env
npm install
npm start          # http://localhost:3000
```

Trigger a check run by hand:

```
curl -X POST http://localhost:8080/api/v1/internal/check/run -H "authentication: <CRON_SECRET>"
```

## Deploy

- **Render** (root `backend`): build `npm install && npx prisma migrate deploy && npm run build`, start `npm run start:prod`, health check `/api/v1/internal/health-check`. Set every key from `example.env` as an environment variable.
- **Vercel** (root `frontend`): set `VITE_APP_API_URL=/api/v1` and `VITE_AUTH_SESSION_STORAGE_KEY`. `vercel.json` forwards `/api/*` to the Render URL, so the login cookie stays same-site.
- **cron-job.org**: `check/run` every minute and `check/rollup` every hour, both with the `authentication` header.
