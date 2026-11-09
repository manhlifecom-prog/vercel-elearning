import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/hoc",
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: "https://thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "https://thayvinhtoan.vn/hoc",
        permanent: true,
        basePath: false,
      },
      {
        source: "/hoc",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "https://thayvinhtoan.vn/hoc",
        permanent: true,
        basePath: false,
      },
      {
        source: "/hoc/:path*",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "https://thayvinhtoan.vn/hoc/:path*",
        permanent: true,
        basePath: false,
      },
      {
        source: "/:path((?!hoc(?:/|$)).+)",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "https://thayvinhtoan.vn/hoc/:path",
        permanent: true,
        basePath: false,
      },
    ];
  },
};

export default nextConfig;
