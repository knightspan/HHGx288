import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { mergeAction } from "../../actions";
import { Block, Table, Tag } from "@/components/admin/ui";
import { UserLink } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { asSystem } from "@/db/client";
import { applicationDecisions, applications, awards, consents, emailLog, eventRoles, events, feedback, payments, profiles, projects, registrations, teamMembers, teams } from "@/db/schema";
import { isAdmin, isStaff } from "@/lib/actor";
import { rupees } from "@/lib/money";
import { requireStaffPage, uuid } from "@/lib/server";
import { emergencyDetails } from "@/lib/services/house";
import { identityVisible } from "@/lib/services/applications";
import { stamp } from "@/lib/time";
export const metadata = { title: "Person" };
export default async function Person({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ emergency?: string }> }) {
  const a = await requireStaffPage(null), { id } = await params, { emergency } = await searchParams;
  if (!uuid.safeParse(id).success) notFound();
  const d = await asSystem(async (tx) => {
    const [p] = await tx.select().from(profiles).where(eq(profiles.id, id));
    const evs = new Map((await tx.select({ id: events.id, title: events.title }).from(events)).map((e) => [e.id, e.title])), mine = <T extends { eventId: string | null }>(xs: T[]) => xs.filter((x) => x.eventId ? isStaff(a, x.eventId) : isAdmin(a));
    return { p, evs, regs: mine(await tx.select().from(registrations).where(eq(registrations.profileId, id)).orderBy(desc(registrations.createdAt))), apps: mine(await tx.select().from(applications).where(eq(applications.profileId, id))).filter((x) => identityVisible(x.status)), decisions: await tx.select({ d: applicationDecisions, eventId: applications.eventId }).from(applicationDecisions).innerJoin(applications, eq(applications.id, applicationDecisions.applicationId)).where(eq(applications.profileId, id)).orderBy(applicationDecisions.createdAt), roles: mine(await tx.select().from(eventRoles).where(eq(eventRoles.profileId, id))), pays: mine(await tx.select().from(payments).where(eq(payments.profileId, id))), mails: mine(await tx.select({ id: emailLog.id, eventId: emailLog.eventId, subject: emailLog.subject, status: emailLog.status, at: emailLog.createdAt }).from(emailLog).where(eq(emailLog.profileId, id)).orderBy(desc(emailLog.createdAt)).limit(40)), builds: mine(await tx.select({ eventId: projects.eventId, title: projects.title, slug: projects.slug, team: teams.name, sent: projects.submittedAt, award: awards.title }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).innerJoin(projects, eq(projects.teamId, teams.id)).leftJoin(awards, eq(awards.projectId, projects.id)).where(eq(teamMembers.profileId, id))), says: mine(await tx.select().from(feedback).where(eq(feedback.profileId, id))), consents: await tx.select().from(consents).where(and(eq(consents.profileId, id))).orderBy(desc(consents.createdAt)) };
  });
  const p = d.p;
  if (!p || !(isAdmin(a) || d.regs.length || d.apps.length || d.roles.length)) notFound();
  const help = d.regs.find((r) => r.eventId === emergency) ? await emergencyDetails(a, emergency!, id) : undefined;
  const title = (x: string | null) => (x ? d.evs.get(x) ?? "" : "General");
  return <><p className="mb-2"><Link className="link" href="/admin/people">All people</Link></p><h1 className="mb-1">{p.name || "No name yet"}</h1><p className="mb-6">{p.email}{p.phone ? `, ${p.phone}` : ""}{p.city ? `, ${p.city}` : ""}. Missed {p.noShowCount} {p.noShowCount === 1 ? "event" : "events"}.{p.handle ? <> <Link className="link" href={`/builders/${p.handle}`}>Public page</Link></> : null}{p.mergedInto ? <> <Link className="link" href={`/admin/people/${p.mergedInto}`}>Merged into another profile</Link></> : null}</p>
    <Block title="Events"><Table caption="Events" head={["Event", "Status", "Building", ""]} empty={d.regs.length ? undefined : "No places at any event."}>{d.regs.map((r) => <tr key={r.id}><td><Link className="link" href={`/admin/events/${r.eventId}/people`}>{title(r.eventId)}</Link></td><td><Tag s={r.status} /></td><td>{r.building}</td><td><Link className="link inline-block py-2" prefetch={false} href={`?emergency=${r.eventId}#emergency`}>Emergency details</Link></td></tr>)}</Table></Block>
    {help !== undefined ? <Block id="emergency" title="Emergency details" help={`${title(emergency!)}. In danger, call 112 first. This look is in the log.`}><div className="card"><p><strong>Call: </strong>{help?.contact || "They gave no emergency contact."}</p><p><strong>Allergies: </strong>{help?.allergies || "None given"}</p><p><strong>Access needs: </strong>{help?.access || "None given"}</p></div></Block> : null}
    {d.apps.length ? <Block title="Applications">{d.apps.map((x) => <div key={x.id} className="card mb-3"><p className="mb-1"><strong>{title(x.eventId)}</strong> <Tag s={x.status} /></p><p><UserLink href={x.buildLink} className="link">The build</UserLink></p><p><strong>Hard: </strong>{x.hardPart}</p><p><strong>Will ship: </strong>{x.willShip}</p><ul className="mt-2 list-disc pl-5 text-[14px]">{d.decisions.filter((y) => y.d.applicationId === x.id).map(({ d: y }) => <li key={y.id}>{stamp(y.createdAt)}: {y.fromStatus.replace("_", " ")} to {y.toStatus.replace("_", " ")}{y.reason ? `, ${y.reason}` : ""}</li>)}</ul></div>)}</Block> : null}
    {d.builds.length ? <Block title="Projects"><ul className="card list-disc !pl-8">{d.builds.map((b, i) => <li key={i}><Link className="link" href={`/projects/${b.slug}`}>{b.title || "Untitled draft"}</Link>, {b.team}, {title(b.eventId)}{b.award ? `. Won: ${b.award}` : ""}</li>)}</ul></Block> : null}
    {d.roles.length ? <Block title="Roles"><p className="card">{d.roles.map((r) => `${r.role} at ${title(r.eventId)}`).join("; ")}</p></Block> : null}
    {d.pays.length ? <Block title="Deposits"><Table caption="Deposits" head={["Event", "Amount", "Status", "Paid"]}>{d.pays.map((x) => <tr key={x.id}><td>{title(x.eventId)}</td><td>{rupees(x.amountPaise)}</td><td><Tag s={x.status} /></td><td>{x.paidAt ? stamp(x.paidAt) : ""}</td></tr>)}</Table></Block> : null}
    {d.says.length ? <Block title="Feedback"><ul className="card list-disc !pl-8">{d.says.map((f) => <li key={f.id}>{title(f.eventId)}: {f.score} of 10. {f.best} {f.fix}</li>)}</ul></Block> : null}
    <Block title="Emails"><Table caption="Emails" head={["When", "Subject", "Status"]} empty={d.mails.length ? undefined : "No emails yet."}>{d.mails.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{stamp(m.at)}</td><td>{m.subject}</td><td><Tag s={m.status} /></td></tr>)}</Table></Block>
    {isAdmin(a) ? <><Block title="Consent record"><Table caption="Consent" head={["When", "What", "Answer", "Version"]} empty={d.consents.length ? undefined : "Nothing recorded."}>{d.consents.map((c) => <tr key={c.id}><td>{stamp(c.createdAt)}</td><td>{c.kind.replace(/_/g, " ")}</td><td>{c.granted ? "Yes" : "No"}</td><td>{c.version}</td></tr>)}</Table></Block>
      {!p.mergedInto && !p.deletedAt ? <Block title="Merge a duplicate" help="Moves everything from the other profile to this one and closes the other. Where both have a place at the same event, this profile's place stays. This cannot be undone."><div className="card max-w-[560px]"><ActionForm action={mergeAction} submit="Merge into this person" confirm={`Merge that profile into ${p.name}? This cannot be undone.`} fields={[{ name: "keep", label: "", type: "hidden", defaultValue: p.id }, { name: "dropEmail", label: "Email of the duplicate", type: "email" }]} /></div></Block> : null}</> : null}</>;
}
