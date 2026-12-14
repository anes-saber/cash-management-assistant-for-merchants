import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // A full-history CSV (150+ days, thousands of rows) can exceed the 1 MB
    // default Server Action limit.
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
