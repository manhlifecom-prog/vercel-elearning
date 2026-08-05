import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/hoc",
  async redirects() {
    return [
      {
        source: "/hoc",
        has: [{ type: "host", value: "thayvinhtoan.vn" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/hoc/:path*",
        has: [{ type: "host", value: "thayvinhtoan.vn" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc/:path*",
        permanent: false,
        basePath: false,
      },
      {
        source: "/",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/hoc",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc",
        permanent: false,
        basePath: false,
      },
      {
        source: "/hoc/:path*",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: "https://onthi.thayvinhtoan.vn/hoc/:path*",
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
