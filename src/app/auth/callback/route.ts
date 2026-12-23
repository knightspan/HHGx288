import { redirect } from "next/navigation";
import { safeNext, setSessionCookie } from "@/lib/server";
import { memberFromIdentity } from "@/lib/services/access";
import { supabaseAuth } from "@/lib/supabase";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, code = q.get("code"), auth = await supabaseAuth();
  const user = code && auth ? (await auth.exchangeCodeForSession(code)).data.user : null;
  /* An address the provider has not confirmed proves nothing, so it cannot open an existing account here. */
  if (!auth || !user?.email || !user.email_confirmed_at) redirect("/signin?why=provider");
  await setSessionCookie(await memberFromIdentity({ id: user.id, email: user.email, name: String(user.user_metadata.full_name ?? user.user_metadata.name ?? "") || undefined }));
  await auth.signOut({ scope: "local" });
  redirect(safeNext(q.get("next")));
}
