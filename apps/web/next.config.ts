import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@musculator/contracts", "@musculator/domain"],
  // Se cargan tal cual en el servidor, sin empaquetar.
  serverExternalPackages: ["web-push"],
  async redirects() {
    return [
      // Legacy routes from the previous shell, kept so old links and installed shortcuts still work.
      { source: "/dashboard", destination: "/", permanent: true },
      { source: "/dashboard/:path*", destination: "/", permanent: true },
      { source: "/lab", destination: "/train", permanent: true },
      { source: "/lab/:path*", destination: "/train", permanent: true },
      { source: "/session/:id", destination: "/live", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
