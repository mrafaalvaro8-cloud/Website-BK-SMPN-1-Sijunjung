import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: "/subject", destination: "/guru?tab=mapel", permanent: false },
      { source: "/subject/:id", destination: "/guru/nilai/:id", permanent: false },
      { source: "/teacher/:path*", destination: "/guru?tab=kelas", permanent: false },
    ];
  },
};

export default nextConfig;
