import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "./env";
/** Which sign-in buttons work right now. Asked of Supabase, so turning a provider on or off there is enough. */
const PROVIDERS = ["google", "github"] as const;
let known: { at: number; on: (typeof PROVIDERS)[number][] } | undefined;
export async function signInProviders() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return [];
  if (known && Date.now() - known.at < 60_000) return known.on;
  try {
    const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!r.ok) throw new Error(`settings ${r.status}`);
    const { external } = (await r.json()) as { external?: Record<string, boolean> };
    known = { at: Date.now(), on: PROVIDERS.filter((p) => external?.[p]) };
  } catch { known = { at: Date.now(), on: known?.on ?? [] }; }
  return known.on;
}
/* Supabase only proves who somebody is, through Google or GitHub. Our own session takes over from there. */
export async function supabaseAuth() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const jar = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => jar.getAll(), setAll: (all) => all.forEach(({ name, value, options }) => jar.set(name, value, options)) } }).auth;
}
