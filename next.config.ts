import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["fishing-market-riba.com"],
  sassOptions: {
    loadPaths: [path.join(process.cwd(), "src/styles")],
    additionalData: `@use "variables" as *;`,
  },
  turbopack: {
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: [{ loader: "@svgr/webpack", options: { svgo: true } }],
    });

    return config;
  },
  images: {
    remotePatterns: [
      new URL('https://ir.ozone.ru/**'),
      new URL('https://i.ibb.co/**'),
    ],
  },
};

export default nextConfig;
