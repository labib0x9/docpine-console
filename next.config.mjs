import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV !== "production";

const trimSlash = (url = "") => url.trim().replace(/\/+$/, "");
const originOf = (url) => {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
};

// Empty NEXT_PUBLIC_API_BASE = same-origin mode: the browser calls /v1/... on
// this app and these rewrites proxy them to BACKEND_URL (see lib/env.ts).
// Rewrites are resolved at build time, so BACKEND_URL must be set for the build.
const apiBase = trimSlash(process.env.NEXT_PUBLIC_API_BASE);
const sseBase = trimSlash(process.env.NEXT_PUBLIC_SSE_BASE) || apiBase;
const backendUrl = trimSlash(process.env.BACKEND_URL) || "http://localhost:8080";
const sameOrigin = apiBase === "";

const apiOrigins = [...new Set([originOf(apiBase), originOf(sseBase)].filter(Boolean))];

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; Turnstile loads from Cloudflare.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigins.join(" ")}${isDev ? " ws: wss:" : ""}`.trim(),
  "frame-src https://challenges.cloudflare.com",
  // The Turnstile login form posts to the API, which redirects to GitHub.
  `form-action 'self' ${apiOrigins.join(" ")} https://github.com`.replace(/\s+/g, " "),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    if (!sameOrigin) return [];
    return [
      { source: "/v1/:path*", destination: `${backendUrl}/v1/:path*` },
      { source: "/healthz", destination: `${backendUrl}/healthz` },
    ];
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@": rootDir,
    };
    return config;
  },
};

export default nextConfig;
