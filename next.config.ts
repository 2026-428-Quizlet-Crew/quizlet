import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // TypeScript 6 supports the compiler API; avoid the failing CLI config loader.
  experimental: { useTypeScriptCli: false },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/home" }],
    };
  },
};

export default nextConfig;
