# Render Keepalive

Cloudflare Worker that keeps the Render free-tier Camille API instance warm.

## What it does

- Cron Trigger fires every 10 minutes: `*/10 * * * *`
- Worker sends `GET` to: `${API_ORIGIN}/health/live`
- Uses the process-only liveness route, not `/health/ready`, so the warm-up does not invoke dependency checks.
- Non-2xx responses and fetch/timeout errors are logged with `console.error`; the scheduled handler never throws.
- Manual trigger: `POST /run` returns the probe result as JSON.

## Setup

From this directory:

```bash
npm install
npx cf auth login
```

`API_ORIGIN` is set to `https://api.camille.hau.sarl` in `cloudflare.config.ts` and `wrangler.jsonc`. Change it there if the API origin differs.

Local development file:

```bash
cp .dev.vars.example .dev.vars
```

## Commands

```bash
npm run dev
```

Trigger manually:

```bash
curl -X POST http://127.0.0.1:8787/run
```

Deploy:

```bash
npm run deploy
```

## Verification

- `curl -i https://api.camille.hau.sarl/health/live` returns `200` with `cache-control: no-store`.
- Cloudflare dashboard → Workers & Pages → `camille-render-keepalive` → Triggers shows the cron, Logs shows scheduled runs.
- After 15+ minutes idle, `/health/live` responds without a Render cold-start delay.

## Notes

- Render free spins down after 15 minutes idle; the 10-minute schedule leaves margin.
- 10-minute probes are ~4.3k requests/day, well within Cloudflare Workers free tier.
- Keep this worker independent of the Camille app repos; the API dependency is only the deployed health URL.
