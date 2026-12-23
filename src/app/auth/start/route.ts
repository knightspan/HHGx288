import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/server";
import { supabaseAuth } from "@/lib/supabase";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, provider = q.get("provider") === "github" ? "github" : "google", auth = await supabaseAuth();
  if (!auth) redirect("/signin");
  const { data } = await auth.signInWithOAuth({ provider, options: { redirectTo: `${env.SITE_URL}/auth/callback?next=${encodeURIComponent(safeNext(q.get("next")))}`, skipBrowserRedirect: true } });
  redirect(data.url ?? "/signin?why=provider");
}
