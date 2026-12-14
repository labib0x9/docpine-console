/**
 * Centralized environment configuration.
 * All backend API and SSE URLs MUST be referenced from here.
 * No hardcoded API URLs should exist outside this file.
 *
 * Two modes:
 * - Same-origin proxy (NEXT_PUBLIC_API_BASE unset or empty): the browser calls
 *   relative `/v1/...` URLs and next.config.mjs rewrites them to BACKEND_URL.
 *   The session cookie then belongs to the frontend's own site, which is the
 *   only setup that works when the frontend and API are on different sites
 *   (for example `*.vercel.app` and your API domain).
 * - Direct (NEXT_PUBLIC_API_BASE set): the browser calls the API origin with
 *   credentials. Only use this when both are on the same site, e.g.
 *   `app.example.com` and `api.example.com`, or `localhost` in development.
 */

const trimSlash = (url: string): string => url.trim().replace(/\/+$/, "");

export const API_BASE = trimSlash(process.env.NEXT_PUBLIC_API_BASE ?? "");

export const SSE_BASE = trimSlash(process.env.NEXT_PUBLIC_SSE_BASE || API_BASE);

export const IS_SAME_ORIGIN_API = API_BASE === "";

export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

export const IS_TURNSTILE_ENABLED = Boolean(TURNSTILE_SITE_KEY);
