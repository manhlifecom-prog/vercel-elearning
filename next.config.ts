import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/hoc",
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "/hoc", permanent: false, basePath: false,
      },
      {
        source: "/:path((?!hoc(?:/|$)).+)",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "/hoc/:path", permanent: false, basePath: false,
      },
    ];
  },
};

export default nextConfig;
