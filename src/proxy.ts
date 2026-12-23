import { type NextRequest, NextResponse } from "next/server";
import { isProduction } from "./lib/env";

/* Security headers on every page. A fresh nonce per request means only our own scripts run. */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabase}`, "font-src 'self'", "media-src 'self'",
    `connect-src 'self' ${supabase} https://api.razorpay.com https://lumberjack.razorpay.com${dev ? " ws:" : ""}`,
    "frame-src https://api.razorpay.com https://checkout.razorpay.com https://challenges.cloudflare.com",
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce); headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  /* Pass links carry a secret in the address, so no other site is told where a visitor came from. */
  res.headers.set("Referrer-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\")");
  if (isProduction) res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return res;
}
export const config = { matcher: [{ source: "/((?!_next/static|_next/image|art/|logos/|icon|sw.js|api/webhooks).*)" }] };
