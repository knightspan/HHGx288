import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { feedbackAction } from "../../actions";
import { PageHero, Section } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { asActor } from "@/db/client";
import { feedback } from "@/db/schema";
import { getEvent } from "@/lib/queries";
import { requirePerson } from "@/lib/server";
export const metadata: Metadata = { title: "Three questions", robots: { index: false } };
export default async function Feedback({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, a = await requirePerson(`/me/${slug}/feedback`), d = await getEvent(slug);
  if (!d) notFound();
  const [f] = await asActor(a, (tx) => tx.select().from(feedback).where(and(eq(feedback.eventId, d.event.id), eq(feedback.profileId, a.profileId))));
  return <><PageHero title="Three questions" intro={`About ${d.event.title}. Be blunt: it helps more.`} /><main id="main"><Section tone="ivory" tight><div className="max-w-[760px]"><ActionForm action={feedbackAction} submit="Send" fields={[
    { name: "eventId", label: "", type: "hidden", defaultValue: d.event.id }, { name: "score", label: "Would you tell a friend to come? 0 is never, 10 is already have.", type: "number", min: 0, max: 10, defaultValue: f?.score },
    { name: "best", label: "What was best?", type: "textarea", rows: 3, optional: true, defaultValue: f?.best }, { name: "fix", label: "What should we fix?", type: "textarea", rows: 3, optional: true, defaultValue: f?.fix }, { name: "met", label: "Who did you meet that you will talk to again?", optional: true, defaultValue: f?.met },
  ]} /></div></Section></main></>;
}
