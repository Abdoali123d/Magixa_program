import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // next.js 16 cacheComponents + partialPrefetching must be enabled together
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
};

export default nextConfig;
