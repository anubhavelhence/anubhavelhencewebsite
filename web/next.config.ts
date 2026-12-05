import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ifdpgpqubiwmnyexinlx.supabase.co",
      },
    ],
  },
};

export default nextConfig;
