import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { finishSignInAction } from "../../actions";
import { PageHero, Section } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { safeNext } from "@/lib/server";
export const metadata: Metadata = { title: "Finish signing in", robots: { index: false, follow: false } };
/* The link works once, and mail scanners open links. So opening it changes nothing until a person presses the button. */
export default async function Finish({ searchParams }: { searchParams: Promise<{ token?: string; next?: string }> }) {
  const q = await searchParams;
  return <><PageHero title="One tap to go" /><main id="main"><Section tone="ivory" tight><div className="flex max-w-[620px] flex-col gap-6">
    <ActionForm action={finishSignInAction} submit="Sign me in" fields={[{ name: "token", label: "", type: "hidden", defaultValue: q.token ?? "" }, { name: "next", label: "", type: "hidden", defaultValue: safeNext(q.next) }]} /><p>Link not working? <Link className="link" href="/signin">Ask for a new one</Link>.</p></div></Section></main></>;
}
