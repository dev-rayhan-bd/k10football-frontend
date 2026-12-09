import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**", // allow ALL domains
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
  // The type check is the most memory-hungry build step. On the small
  // production server, build with SKIP_TYPECHECK=1 to skip it (run a normal
  // `yarn build` locally to type-check). Unset, the build type-checks as usual.
  typescript: {
    ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1",
  },
};

export default nextConfig;
