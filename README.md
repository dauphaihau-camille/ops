# Camille Ops

Operations assets for Camille deployments (Cloudflare Workers, cron jobs, platform keep-alives).

Each worker is isolated under `workers/<name>/` with its own `cloudflare.config.ts`, deploy script, and Cloudflare Worker name so jobs can deploy, rotate config, and fail independently.

## Workers

| Worker | Schedule | Target | Purpose |
|---|---|---|---|
| `render-keepalive` | `*/10 * * * *` | `https://api.camille.hau.sarl/health/live` | Keeps the Render free-tier API instance warm so browser requests do not hit a cold start. |

## Conventions

- Workers do not import code from `camille`, `web`, or `api` repos; targets are configured via `vars` / secrets per worker.
- Use process-only liveness routes for keep-alive (`GET /health/live`), not readiness/dependency probes.
- Deploy each worker from its own directory:

```bash
cd workers/<name>
npm install
npm run deploy   # cf deploy
```

See each worker's README for required config and verification steps.
