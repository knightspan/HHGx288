import type { Metadata } from "next";
import { signInAction } from "../actions";
import { Notice, PageHero, Section } from "@/components/site/chrome";
import { BotCheck } from "@/components/ui/bits";
import { ActionForm } from "@/components/ui/form";
import { env } from "@/lib/env";
import { getActor, safeNext } from "@/lib/server";
export const metadata: Metadata = { title: "Find my pass", robots: { index: false } };
const WHY: Record<string, string> = { expired: "That link has expired. Enter your email and we will send a new one.", slow: "Too many tries. Please wait a few minutes.", provider: "That sign-in did not finish. Use your email instead." };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; why?: string }> }) {
  const q = await searchParams, next = safeNext(q.next), a = await getActor(), oauth = !!(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return <><PageHero title="Find my pass" intro="Enter the email you used. We send a link, you open it, you are in. No password." />
    <main id="main"><Section tone="ivory" tight><div className="grid items-start gap-14 lg:grid-cols-[1.1fr_1fr]"><div className="flex flex-col gap-6">
      {q.why && WHY[q.why] ? <Notice tone="warn">{WHY[q.why]}</Notice> : null}{a.profileId ? <Notice>You are already in as {a.name || a.email}. {a.mode === "guest" ? "Sign in here to use organiser, judge or reviewer tools." : ""}</Notice> : null}
      <ActionForm action={signInAction} submit="Email me a link" fields={[{ name: "next", label: "", type: "hidden", defaultValue: next }, { name: "email", label: "Email", type: "email", autoComplete: "email" }]} extra={<BotCheck siteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />} />
      {oauth ? <div className="flex flex-wrap gap-3"><a className="btn btn-white" href={`/auth/start?provider=google&next=${encodeURIComponent(next)}`}>Continue with Google</a><a className="btn btn-white" href={`/auth/start?provider=github&next=${encodeURIComponent(next)}`}>Continue with GitHub</a></div> : null}</div>
      <div><h2 className="h2-s mb-6">You may not need this</h2><dl className="flex flex-col gap-5 text-[20px]">{[["Browsing, RSVPs and applications", "No sign-in at all. Fill in the form and go."], ["Your ticket and everything about it", "Open the link in any email from us. That is enough."], ["Helping at an event", "Use the helper link your organiser sent. It works for that event only."], ["Running an event", "Sign in here. Organiser and admin tools need a confirmed email."]].map(([k, v]) => <div key={k} className="border-t-4 border-ink pt-3"><dt className="font-extrabold">{k}</dt><dd>{v}</dd></div>)}</dl></div></div></Section></main></>;
}
