import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { deleteAccountAction, profileAction, signOutAction } from "./actions";
import { PageHero, Section } from "@/components/site/chrome";
import { ActionButton, ActionForm } from "@/components/ui/form";
import { asActor, asSystem } from "@/db/client";
import { applications, certificates, events, profiles, profileSkills, projects, registrations, teamMembers, teams } from "@/db/schema";
import { isAnyStaff } from "@/lib/actor";
import { APPLICATION_WORDS, PLACE_WORDS } from "@/lib/words";
import { requirePerson } from "@/lib/server";
import { dateRange } from "@/lib/time";
export const metadata: Metadata = { title: "My pass", robots: { index: false } };

export default async function Me() {
  const a = await requirePerson("/me");
  const d = await asActor(a, async (tx) => ({
    p: (await tx.select().from(profiles).where(eq(profiles.id, a.profileId)))[0]!, skills: (await tx.select().from(profileSkills).where(eq(profileSkills.profileId, a.profileId))).map((s) => s.skill),
    regs: await tx.select({ r: registrations, e: events }).from(registrations).innerJoin(events, eq(events.id, registrations.eventId)).where(eq(registrations.profileId, a.profileId)).orderBy(desc(events.startsAt)),
    apps: await tx.select({ a: applications, e: events }).from(applications).innerJoin(events, eq(events.id, applications.eventId)).where(eq(applications.profileId, a.profileId)).orderBy(desc(events.startsAt)),
    certs: await tx.select({ c: certificates, title: events.title }).from(certificates).innerJoin(events, eq(events.id, certificates.eventId)).where(eq(certificates.profileId, a.profileId)),
  }));
  const built = await asSystem((tx) => tx.select({ title: projects.title, slug: projects.slug, team: teams.name, event: events.slug, status: events.status, sent: projects.submittedAt }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).innerJoin(projects, eq(projects.teamId, teams.id)).innerJoin(events, eq(events.id, teams.eventId)).where(eq(teamMembers.profileId, a.profileId)));
  const cards = [...d.apps.map(({ a: x, e }) => ({ e, words: APPLICATION_WORDS[x.status] })), ...d.regs.filter(({ e }) => !d.apps.some((x) => x.e.id === e.id)).map(({ r, e }) => ({ e, words: PLACE_WORDS[r.status] }))];
  return <><PageHero title={`Namaste${d.p.name ? `, ${d.p.name.split(" ")[0]}` : ""}`} intro="Your tickets, teams and settings. All in one place.">
    <div className="flex flex-wrap gap-3">{isAnyStaff(a) ? <Link className="btn" href="/admin">Admin</Link> : null}{a.roles.length ? <Link className="btn btn-ghost" href="/work">My crew tools</Link> : null}<ActionButton action={signOutAction} className="btn btn-ghost !text-ivory">Sign out</ActionButton></div></PageHero>
    <main id="main"><Section tone="rose" tight><h2 className="h2-s mb-7">My events</h2>
      {cards.length ? <ul className="grid gap-6 md:grid-cols-2">{cards.map(({ e, words }) => <li key={e.id} className="card flex flex-col gap-2"><span className="plate plate-sm self-start">{words.short}</span><h3 className="text-[30px] leading-tight"><Link className="no-underline hover:underline" href={`/me/${e.slug}`}>{e.title}</Link></h3><p className="font-bold">{dateRange(e.startsAt, e.endsAt)}</p><p>{words.long}</p><Link className="link mt-auto" href={`/me/${e.slug}`}>Open<span className="sr-only"> {e.title}</span></Link></li>)}</ul>
        : <p className="card">You have no events yet. <Link className="link" href="/events">See what is coming</Link>.</p>}
      {built.length ? <><h2 className="h2-s mt-14 mb-7">My projects</h2><ul className="grid gap-4 md:grid-cols-2">{built.map((b) => <li key={b.slug} className="card"><strong>{b.title || "Untitled project"}</strong><p>{b.team}</p>{["ended", "archived"].includes(b.status) && b.sent ? <Link className="link" href={`/projects/${b.slug}`}>See the page</Link> : <Link className="link" href={`/events/${b.event}/team`}>Open the team page</Link>}</li>)}</ul></> : null}
      {d.certs.length ? <><h2 className="h2-s mt-14 mb-7">Certificates</h2><ul className="flex flex-col gap-3">{d.certs.map(({ c, title }) => <li key={c.id}><Link className="link" href={`/certificates/${c.code}`}>{title}</Link></li>)}</ul></> : null}</Section>
      <Section tone="ivory" tight><div className="grid gap-14 lg:grid-cols-[1.3fr_1fr]"><div><h2 className="h2-s mb-7">Profile</h2><ActionForm action={profileAction} submit="Save my profile" fields={[
        { name: "name", label: "Name", defaultValue: d.p.name, half: true, autoComplete: "name" }, { name: "city", label: "City", defaultValue: d.p.city, half: true, optional: true, autoComplete: "address-level2" },
        { name: "phone", label: "Phone", type: "tel", defaultValue: d.p.phone, half: true, optional: true, why: "Only organisers of your events see it." }, { name: "handle", label: "Handle", defaultValue: d.p.handle, half: true, optional: true, why: "The address of your public page." },
        { name: "bio", label: "What you build", type: "textarea", rows: 3, defaultValue: d.p.bio, optional: true }, { name: "link", label: "One link", type: "url", defaultValue: d.p.link, optional: true }, { name: "skills", label: "Skills", defaultValue: d.skills.join(", "), optional: true, why: "Up to eight, with commas between them." },
        { name: "isPublic", label: "Show me in the public builder directory", type: "checkbox", optional: true, defaultChecked: d.p.isPublic, why: "Off unless you turn it on. Shows your name, handle, city, bio, link, skills and finished projects. Never your email or phone." },
        { name: "marketingOptIn", label: "Tell me about future events", type: "checkbox", optional: true, defaultChecked: d.p.marketingOptIn },
      ]} /></div>
        <div className="flex flex-col gap-8"><div><h2 className="h2-s mb-4">Privacy</h2><p>Signed in as <strong className="break-all">{d.p.email}</strong>, {a.mode === "guest" ? "through a private pass link" : a.mode === "crew" ? "through a helper link" : "with your email"}.</p><p className="mt-4"><a className="btn btn-white" href="/api/my-data">Download my data</a></p></div>
          <details className="card"><summary className="font-extrabold">Delete my account</summary><p className="my-4">This frees any place you hold and removes your details. Records of payments and refunds stay, without your name, because accounts require them. It cannot be undone.</p><ActionForm action={deleteAccountAction} submit="Delete my account" tone="btn-red" fields={[{ name: "confirm", label: "Type the word delete" }]} /></details></div></div></Section></main></>;
}
