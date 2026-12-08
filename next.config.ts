import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/hoc",
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() {
    // Web chỉ còn Thầy Vinh AI: các trang học sinh cũ chuyển sang /ai (file trang vẫn giữ).
    const aiOnly = [
      "/", "/catalog", "/courses", "/dashboard", "/learn/:path*", "/products", "/progress",
      "/tests", "/tests/:path*", "/materials/:path*", "/notifications", "/support",
    ].map((source) => ({ source, destination: "/ai", permanent: false }));
    // Quản trị chỉ còn phần AI: soạn khóa học/video chuyển về Giáo án AI.
    aiOnly.push({ source: "/admin/studio/:path*", destination: "/admin/ai", permanent: false });
    const membershipHost = (process.env.NEXT_PUBLIC_TVT_MEMBERSHIP_ORIGIN || "https://onthi.thayvinhtoan.vn").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return [
      ...aiOnly,
      {
        source: "/",
        has: [{ type: "host", value: "vercel-elearning.vercel.app" }],
        destination: `https://${membershipHost}/hoc`,
        permanent: false,
        basePath: false,
      },
      {
        source: "/",
        has: [{ type: "host", value: membershipHost }],
        destination: "/hoc", permanent: false, basePath: false,
      },
      {
        source: "/:path((?!hoc(?:/|$)).+)",
        has: [{ type: "host", value: membershipHost }],
        destination: "/hoc/:path", permanent: false, basePath: false,
      },
    ];
  },
};

export default nextConfig;
