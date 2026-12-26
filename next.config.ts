import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: {
    // Las fotos llegan ya achicadas desde el navegador; el depósito acepta hasta 4 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
