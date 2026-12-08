import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf.js optionally requires "canvas" on the server; the browser never needs it.
  webpack: (config) => {
    config.resolve.alias = { ...(config.resolve.alias ?? {}), canvas: false };
    return config;
  },
};

export default nextConfig;
