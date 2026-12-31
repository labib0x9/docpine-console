import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "") || "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // Expose BACKEND_URL to client bundles (lib/env.ts); inlined at build time.
  env: {
    BACKEND_URL: backendUrl,
  },
  // Forward /v1/* to the backend. Read at build time.
  async rewrites() {
    if (!backendUrl) return [];
    return [{ source: "/v1/:path*", destination: `${backendUrl}/v1/:path*` }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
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