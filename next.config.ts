import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["embedded-postgres", "postgres", "sharp", "@pdf-lib/fontkit"],
  agentRules: false,
  experimental: { serverActions: { bodySizeLimit: "8mb" }, agentUpgrade: false },
  outputFileTracingIncludes: { "/certificates/[code]/pdf": ["./node_modules/@fontsource/**/*.woff"], "/**/opengraph-image": ["./node_modules/@fontsource/**/*.woff"] },
};
export default config;
