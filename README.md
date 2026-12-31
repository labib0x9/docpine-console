# Docpine Console

Next.js console for the Docpine labs API. Authenticate with GitHub, save a default repository, enqueue lab runs, and stream runner output over Server-Sent Events.

## Getting Started

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

- `NEXT_PUBLIC_API_BASE`: Docpine API base URL (fallback: `BACKEND_URL`, then `http://localhost:8080`), set to `/` when deploying to vercel.
- `NEXT_PUBLIC_SSE_BASE`: SSE base URL (fallback: `NEXT_PUBLIC_API_BASE`, then `BACKEND_URL`, then `http://localhost:8080`), set to `/` when deploying to vercel.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: optional Cloudflare Turnstile site key; the widget and run verification are disabled when empty
- `BACKEND_URL`: optional backend origin (e.g. `https://your-tunnel.example` — origin only, no `/v1` or trailing slash). Used as fallback for `NEXT_PUBLIC_API_BASE` and `NEXT_PUBLIC_SSE_BASE` when they are empty, and for the `/v1/*` proxy rewrite below.

### Backend proxy (`BACKEND_URL`)

`BACKEND_URL` is read **at build time** (redeploy after changing it on Vercel, or pass `--build-arg BACKEND_URL=...` for Docker builds). It is inlined into client bundles (exposed to the browser — do not put secrets in it) and used in two ways:

1. **API/SSE base URL fallback** (`lib/env.ts`): when `NEXT_PUBLIC_API_BASE` and `NEXT_PUBLIC_SSE_BASE` are empty, `API_BASE` and `SSE_BASE` resolve to `BACKEND_URL` (only falling back to `http://localhost:8080` when `BACKEND_URL` is also empty). In this case the browser calls `BACKEND_URL` **directly**, not through the proxy — so backend CORS must allow the frontend origin and cookies must work cross-origin (`SameSite=None; Secure`). Note that local `.env` / `.env.local` files set `NEXT_PUBLIC_API_BASE=http://localhost:8080`, which takes precedence until cleared.
2. **Server-side proxy rewrite**: Next.js rewrites `/v1/:path*` to `${BACKEND_URL}/v1/:path*`. For example, with `BACKEND_URL=https://your-tunnel.example`:

   `https://your-app.vercel.app/v1/auth/callback?...` → `https://your-tunnel.example/v1/auth/callback?...`

   This is a server-side proxy, not a browser redirect — the browser URL stays on the frontend domain. It only applies to requests that actually hit the Next.js server's `/v1/*` (e.g. GitHub OAuth callback pointed at `https://your-app.vercel.app/v1/auth/callback`). Keep OAuth login and callback on the **same origin**, otherwise the OAuth `state` cookie set at login is missing at callback.

When Turnstile is configured, login submits a native POST form to `/v1/auth/login` with `cf-turnstile-response`. Starting a run sends the token in the `CF-Turnstile-Response` header.

## Architecture

- The console talks only to the Docpine HTTP API and SSE endpoint.
- The API authenticates users with a signed `session` cookie.
- The API enqueues lab runs in RabbitMQ; a separate worker executes tests in Docker.
- The worker publishes `status`, `output`, `result`, and `error` events through RabbitMQ; the API mirrors them to the browser as SSE.
- Run detail streams `status`, `output`, `result`, `error`, and `ping` events and closes the stream after terminal events.

## Pages

- `/`: dashboard with saved repo, labs, and recent runs
- `/login`: GitHub OAuth login
- `/labs`: lab catalog
- `/labs/[id]`: lab details and run creation
- `/runs`: run history
- `/runs/[runID]`: live run output and persisted result
- `/settings`: profile and saved repository

## Scripts

- `npm run dev`: start the development server
- `npm run build`: create a production build
- `npm run start`: serve the production build
- `npm run lint`: run `oxlint`
