import type { MetadataRoute } from "next";
import { env, isProduction } from "@/lib/env";
export default function robots(): MetadataRoute.Robots { return isProduction ? { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/me", "/work", "/crew", "/p/", "/api", "/signin", "/unsubscribe"] }, sitemap: `${env.SITE_URL}/sitemap.xml` } : { rules: { userAgent: "*", disallow: "/" } }; }
