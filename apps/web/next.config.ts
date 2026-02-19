import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@premade/ui", "@premade/types"],
};

export default nextConfig;
