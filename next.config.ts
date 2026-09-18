import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/hoc",
  assetPrefix: process.env.NODE_ENV === "production" ? "https://onthi.thayvinhtoan.vn/hoc" : undefined,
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
        destination: "https://onthi.thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/:path((?!hoc(?:/|$)).+)",
        has: [{ type: "host", value: "onthi.thayvinhtoan.vn" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc/:path",
        permanent: false,
        basePath: false,
      },
    ];
  },
};

export default nextConfig;
