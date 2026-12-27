import type { NextConfig } from "next";

// Express API origin — set EXPRESS_API_URL in .env.local for production.
const expressApi = process.env.EXPRESS_API_URL || "http://localhost:5000";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /**
   * The booking API lives in Express (server/). Rewriting these prefixes
   * keeps everything same-origin, so the HTTPOnly JWT cookie rides along
   * automatically on every /api/studios|bookings|users request — no CORS,
   * no credentials quirks. /api/auth and /api/token stay local (filesystem
   * routes win over afterFiles rewrites).
   */
  async rewrites() {
    const prefixes = ["studios", "bookings", "users"];
    return prefixes.flatMap((p) => [
      { source: `/api/${p}`, destination: `${expressApi}/api/${p}` },
      { source: `/api/${p}/:path*`, destination: `${expressApi}/api/${p}/:path*` },
    ]);
  },
};

export default nextConfig;
