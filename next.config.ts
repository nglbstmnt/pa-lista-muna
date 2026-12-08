import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // pdf.js optionally imports "canvas" for Node; the browser never needs it.
    resolveAlias: { canvas: "./lib/empty-module.ts" },
  },
};

export default nextConfig;
