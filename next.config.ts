import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["embedded-postgres", "postgres", "sharp", "@pdf-lib/fontkit"],
  agentRules: false,
  /* The browser half of the bot check. The same choice is made in lib/env.ts. */
  env: { NEXT_PUBLIC_BOT_CHECK: process.env.VERCEL && !process.env.TURNSTILE_SECRET_KEY ? "vercel" : "" },
  experimental: { serverActions: { bodySizeLimit: "8mb" }, agentUpgrade: false },
  outputFileTracingIncludes: { "/certificates/[code]/pdf": ["./node_modules/@fontsource/**/*.woff"], "/**/opengraph-image": ["./node_modules/@fontsource/**/*.woff"] },
};
export default config;
