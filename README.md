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

- `NEXT_PUBLIC_API_BASE`: Docpine API origin for **direct mode**. Leave it empty for **same-origin proxy mode**.
- `NEXT_PUBLIC_SSE_BASE`: SSE origin (default: `NEXT_PUBLIC_API_BASE`)
- `BACKEND_URL`: API origin that proxy mode rewrites `/v1/*` and `/healthz` to (default: `http://localhost:8080`). Read at build time.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: optional Cloudflare Turnstile site key; the widget and run verification are disabled when empty

### Direct vs. proxy mode

The API's session cookie is `SameSite=Lax`, so browsers only send it to the API when the console and the API are on the **same site**. `localhost:3000` → `localhost:8080` and `app.example.com` → `api.example.com` are fine in direct mode. Different sites are not, for example `*.vercel.app` → `api.example.com`. Login would appear to succeed, then every request returns 401.

For different sites, use proxy mode: leave `NEXT_PUBLIC_API_BASE` empty and set `BACKEND_URL`. On the API, set `GITHUB_CALLBACK_URL=https://<console>/v1/auth/callback` and `FRONTEND_URL=https://<console>`. See the backend's `docs/deployment.md`.

When Turnstile is configured, login submits a native POST form to `/v1/auth/login` with `cf-turnstile-response`. Starting a run sends the token in the `CF-Turnstile-Response` header.

## Architecture

- The console talks only to the Docpine HTTP API and SSE endpoint.
- The API authenticates users with a signed `session` cookie.
- The API enqueues lab runs in RabbitMQ; a separate worker executes tests in Docker.
- The worker publishes `status`, `output`, `result`, and `failed` events through RabbitMQ; the API mirrors them to the browser as SSE.
- Run detail streams `status`, `output`, `result`, `failed`, and `ping` events. The terminal `result`/`failed` event carries the full output, which replaces the streamed chunks, and closes the stream. (A legacy failure event named `error` is still understood; it is told apart from a dropped connection because it carries data.)
- Lists use `GET /v1/runs` (all labs) and run pages resolve their lab with `GET /v1/runs/{id}`, one request each. `GET /v1/labs` and `GET /v1/labs/{id}` are public, so anonymous visitors can browse labs.
- Failed GitHub logins return to `/login?error=<code>`, where the page explains the failure.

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
- `npm test`: run the Vitest unit tests (`lib/__tests__`: SSE event handling, API client, formatting)
- `npm run typecheck`: `tsc --noEmit`
