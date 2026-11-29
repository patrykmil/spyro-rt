import type { NextConfig } from "next";

const apiOrigin = process.env.API_ORIGIN;

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "127.0.0.1",
    "100.124.112.126",
    "dt0.tail53d718.ts.net",
  ],
  ...(apiOrigin
    ? {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `${apiOrigin}/api/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
