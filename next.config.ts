import type { NextConfig } from "next";

const CORS_HEADERS = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" },
  {
    key: "Access-Control-Allow-Headers",
    value: "Content-Type, Authorization",
  },
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/agent-manifest.json",
        headers: [
          ...CORS_HEADERS,
          { key: "Content-Type", value: "application/json; charset=utf-8" },
        ],
      },
      {
        source: "/auraguard.network.json",
        headers: [
          ...CORS_HEADERS,
          { key: "Content-Type", value: "application/json; charset=utf-8" },
        ],
      },
      {
        source: "/agent-mcp.json",
        headers: [
          ...CORS_HEADERS,
          { key: "Content-Type", value: "application/json; charset=utf-8" },
        ],
      },
      {
        source: "/links.json",
        headers: [
          ...CORS_HEADERS,
          { key: "Content-Type", value: "application/json; charset=utf-8" },
        ],
      },
      {
        source: "/.well-known/:path*",
        headers: [
          ...CORS_HEADERS,
          { key: "Content-Type", value: "application/json; charset=utf-8" },
        ],
      },
      {
        source: "/site-actions.js",
        headers: [
          ...CORS_HEADERS,
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
        ],
      },
      {
        source: "/runtime/:path*",
        headers: CORS_HEADERS,
      },
      {
        source: "/bridge/:path*",
        headers: CORS_HEADERS,
      },
    ];
  },
};

export default nextConfig;
