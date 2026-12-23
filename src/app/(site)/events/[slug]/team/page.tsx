import { and, eq, isNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { createTeamAction, joinTeamAction, leaveTeamAction, messageAction, pledgeAction, postAction, removePostAction, removeShotAction, renewInviteAction, screenshotAction } from "../../../me/actions";
import { signedUrl } from "@/adapters/storage";
import { Notice, PageHero, Section } from "@/components/site/chrome";
import { ProjectEditor } from "@/components/site/project-editor";
import { Shot } from "@/components/site/shot";
import { CopyButton } from "@/components/ui/bits";
import { ActionButton, ActionForm } from "@/components/ui/form";
import { asActor, asSystem } from "@/db/client";
import { judgeAssignments, pledges, profiles, progressReviews, projectMedia, projects, registrations, teamInvites, teamMembers, teams } from "@/db/schema";
import { getEvent } from "@/lib/queries";
import { requirePerson } from "@/lib/server";
import { board, deadlineFor, MAX_SHOTS } from "@/lib/services/teams";
import { stamp } from "@/lib/time";
export const metadata: Metadata = { title: "Team and project", robots: { index: false } };
const COLOUR: Record<string, string> = { green: "#3FBDB4", amber: "#FFB81F", red: "#FFD2C4" };

export default async function Team({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ reply?: string }> }) {
  const { slug } = await params, { reply } = await searchParams, a = await requirePerson(`/events/${slug}/team${reply ? `?reply=${reply}` : ""}`), d = await getEvent(slug);
  if (!d?.event.settings.teams) notFound();
  const e = d.event, me = a.profileId;
  const mine = await asActor(a, async (tx) => {
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, me)));
    const [t] = await tx.select({ t: teams, p: projects }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).innerJoin(projects, eq(projects.teamId, teams.id)).where(and(eq(teamMembers.eventId, e.id), eq(teamMembers.profileId, me)));
    if (!t) return { r, t: null };
    const [now] = await tx.execute<{ now: string }>(sql`select now()`);
    return { r, t, now: new Date(now!.now), invite: (await tx.select().from(teamInvites).where(and(eq(teamInvites.teamId, t.t.id), isNull(teamInvites.revokedAt))))[0], pledge: (await tx.select().from(pledges).where(eq(pledges.teamId, t.t.id)))[0], reviews: await tx.select().from(progressReviews).where(eq(progressReviews.teamId, t.t.id)).orderBy(progressReviews.checkpoint), media: await tx.select().from(projectMedia).where(eq(projectMedia.projectId, t.p.id)) };
  });
  if (!mine.t && !["confirmed", "checked_in"].includes(mine.r?.status ?? "")) return <><PageHero title="Teams come after your place" intro="You need a confirmed place at this event before you can join a team."><Link className="btn" href={`/me/${slug}`}>Open my pass</Link></PageHero><main id="main" /></>;
  const members = mine.t ? await asSystem((tx) => tx.select({ id: profiles.id, name: profiles.name }).from(teamMembers).innerJoin(profiles, eq(profiles.id, teamMembers.profileId)).where(eq(teamMembers.teamId, mine.t!.t.id)).orderBy(teamMembers.createdAt)) : [];
  /* Every team gets the judges' notes, unnamed, once results are out. */
  const notes = mine.t && e.resultsPublishedAt ? (await asSystem((tx) => tx.select({ note: judgeAssignments.note }).from(judgeAssignments).where(eq(judgeAssignments.projectId, mine.t!.p.id)))).map((n) => n.note).filter(Boolean) : [];
  const posts = await board(e.id), myPost = posts.find((p) => p.profileId === me), ev = { name: "eventId", label: "", type: "hidden" as const, defaultValue: e.id };
  const t = mine.t, closes = t ? deadlineFor(e, t.p.extendedUntil) : null, open = !!closes && mine.now! < closes && ["open", "closed", "live"].includes(e.status), p = t?.p;
  const shots = t ? await Promise.all((mine.media ?? []).map(async (m) => ({ ...m, url: await signedUrl(m.path) }))) : [], replyTo = reply ? posts.find((x) => x.profileId === reply) : null;
  return <><PageHero title={t ? t.t.name : "Find your people"} intro={t ? `${e.title}. Table ${t.t.tableNumber}.` : `Teams at ${e.title} have up to ${e.settings.teamSize} people. Solo counts: make a team of one.`} />
    <main id="main">
      {!t ? <Section tone="rose" tight><div className="grid gap-8 md:grid-cols-2"><div className="card"><h2 className="mb-4 text-[30px]">Start a team</h2><ActionForm action={createTeamAction} submit="Create team" fields={[ev, { name: "name", label: "Team name" }]} /></div><div className="card"><h2 className="mb-4 text-[30px]">Join a team</h2><ActionForm action={joinTeamAction} submit="Join" fields={[ev, { name: "code", label: "Invite code", autoComplete: "off", why: "Six letters and numbers from the captain." }]} /></div></div></Section>
        : <Section tone="rose" tight><div className="grid items-start gap-8 md:grid-cols-2"><div className="card"><h2 className="mb-4 text-[30px]">Team</h2><ul className="mb-5 flex flex-col gap-1 text-[20px]">{members.map((m) => <li key={m.id}><strong>{m.name || "Builder"}</strong>{m.id === t.t.captainId ? ", captain" : ""}</li>)}</ul>
          {mine.invite && members.length < e.settings.teamSize ? <div className="mb-5"><p>Invite code</p><p className="my-2 flex flex-wrap items-center gap-3"><span className="plate">{mine.invite.code}</span><CopyButton text={mine.invite.code} /></p>{t.t.captainId === me ? <ActionButton action={renewInviteAction} values={{ teamId: t.t.id }} className="link min-h-[44px]">Make a new code</ActionButton> : null}</div> : null}
          {!p!.submittedAt ? <ActionButton action={leaveTeamAction} values={{ eventId: e.id }} className="btn btn-white btn-sm" confirm="Leave this team?">Leave the team</ActionButton> : null}</div>
          <div className="flex flex-col gap-8">{e.type === "house" ? <div className="card"><h2 className="mb-3 text-[30px]">Our pledge</h2><p className="mb-4">One sentence. What will strangers be able to do by Sunday? It goes on the wall.</p><ActionForm action={pledgeAction} submit="Put it on the wall" fields={[ev, { name: "body", label: "By Sunday we will ship", type: "textarea", rows: 2, defaultValue: mine.pledge?.body }]} /></div> : null}
            {mine.reviews?.length ? <div className="card"><h2 className="mb-3 text-[30px]">Mentor reviews</h2><ul className="flex flex-col gap-3">{mine.reviews.map((r) => <li key={r.id}><span className="plate plate-sm" style={{ background: COLOUR[r.status] }}>Review {r.checkpoint}: {r.status}</span>{r.blocker ? <p className="mt-1"><strong>Blocker:</strong> {r.blocker}</p> : null}</li>)}</ul></div> : null}</div></div></Section>}

      {t && p ? <Section tone="ivory" tight><div className="max-w-[820px]"><h2 className="h2-s mb-4">Project</h2>
        {p.submittedAt ? <div className="mb-6"><Notice tone="ok">Submitted {stamp(p.submittedAt)}. {open ? `You can edit until ${stamp(closes!)}.` : "Editing is closed."}</Notice></div> : null}
        {!open ? <Notice tone="warn">{closes && mine.now! >= closes ? `Submissions closed at ${stamp(closes)}, by our server's clock.` : "Submissions are not open."}{p.submittedAt ? "" : " Speak to an organiser if you need help."}</Notice>
          : <><ProjectEditor projectId={p.id} submitted={!!p.submittedAt} closesAt={closes!.toISOString()} serverNow={mine.now!.toISOString()} fields={[
            { name: "projectId", label: "", type: "hidden", defaultValue: p.id }, { name: "title", label: "Title", defaultValue: p.title }, { name: "summary", label: "One-line summary", defaultValue: p.summary, why: "Who it is for and what it does." },
            { name: "description", label: "Description", type: "textarea", rows: 7, optional: true, defaultValue: p.description, why: "The problem, how it works, what broke, what is next." },
            ...(d.tracks.length ? [{ name: "trackId", label: "Track", type: "select" as const, half: true, optional: true, defaultValue: p.trackId, options: [{ value: "", label: "Choose one" }, ...d.tracks.map((x) => ({ value: x.id, label: x.name }))] }] : []),
            ...(d.challenges.length ? [{ name: "challengeId", label: "Challenge", type: "select" as const, half: true, optional: true, defaultValue: p.challengeId, options: [{ value: "", label: "None" }, ...d.challenges.map((x) => ({ value: x.id, label: x.title }))] }] : []),
            { name: "demoUrl", label: "Live demo", type: "url", optional: true, defaultValue: p.demoUrl, placeholder: "https://", why: "At least one of these three links." }, { name: "repoUrl", label: "Code", type: "url", optional: true, half: true, defaultValue: p.repoUrl, placeholder: "https://" }, { name: "videoUrl", label: "Video", type: "url", optional: true, half: true, defaultValue: p.videoUrl, placeholder: "https://" },
            { name: "existedBefore", label: "What existed before the event?", type: "textarea", rows: 3, defaultValue: p.existedBefore, why: "Old work is welcome when you say so. Write 'Nothing' if you started from zero." },
            { name: "aiUse", label: "What did AI tools do?", type: "textarea", rows: 2, optional: true, defaultValue: p.aiUse, why: "Use anything you like. Judges may ask you to explain any part." },
            { name: "wantsStage", label: "We would like to demo on stage if we are picked", type: "checkbox", optional: true, defaultChecked: p.wantsStage, why: "Turn this off to submit without presenting. Judges still visit your table." },
          ]} />
          <div className="mt-12"><h3 className="mb-4 text-[28px]">Screenshots, up to {MAX_SHOTS}</h3>{shots.length ? <ul className="mb-6 grid gap-4 sm:grid-cols-3">{shots.map((m) => <li key={m.id}><Shot m={m} /><ActionButton action={removeShotAction} values={{ id: m.id }} className="link min-h-[44px]">Remove</ActionButton></li>)}</ul> : null}
            {shots.length < MAX_SHOTS ? <ActionForm action={screenshotAction} submit="Add screenshot" tone="btn-white" clearOnOk fields={[{ name: "projectId", label: "", type: "hidden", defaultValue: p.id }, { name: "file", label: "Image", type: "file", accept: "image/png,image/jpeg,image/webp,image/avif", why: "Up to 6 MB. We remove location data." }, { name: "alt", label: "Describe it in a few words", why: "For people using a screen reader." }]} /> : null}</div></>}</div></Section> : null}

      {notes.length ? <Section tone="peacock" tight><h2 className="h2-s mb-6">What the judges wrote</h2><ul className="grid gap-5 md:grid-cols-2">{notes.map((n, i) => <li key={i} className="border-t-[5px] border-marigold pt-3 text-[20px] whitespace-pre-line">{n}</li>)}</ul></Section> : null}
      <Section tone="marigold" tight><h2 className="h2-s mb-3">Find a team</h2><p className="mb-8 max-w-[38em]">Everyone here has a place at this event. Messages go through the site: nobody sees your email or phone.</p>
        {reply ? <div id="message" className="card mb-10 max-w-[720px]"><h3 className="mb-3 text-[28px]">Reply{replyTo ? ` to ${replyTo.name}` : ""}</h3><ActionForm action={messageAction} submit="Send reply" clearOnOk fields={[ev, { name: "to", label: "", type: "hidden", defaultValue: reply }, { name: "message", label: "Message", type: "textarea", rows: 3 }]} /></div> : null}
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.5fr]"><div className="card"><h3 className="mb-4 text-[28px]">{myPost ? "Your post" : "Put yourself on the board"}</h3><ActionForm action={postAction} submit={myPost ? "Update" : "Post it"} fields={[ev, { name: "offers", label: "I bring", defaultValue: myPost?.offers, placeholder: "Firmware, soldering, terrible jokes" }, { name: "wants", label: "I need", defaultValue: myPost?.wants, placeholder: "Somebody who can design" }, { name: "idea", label: "Idea", optional: true, defaultValue: myPost?.idea }]} />{myPost ? <div className="mt-3"><ActionButton action={removePostAction} values={{ eventId: e.id }} className="link min-h-[44px]">Take me off the board</ActionButton></div> : null}</div>
          {posts.filter((x) => x.profileId !== me).length ? <ul className="flex flex-col gap-5">{posts.filter((x) => x.profileId !== me).map((x) => <li key={x.profileId} className="card"><strong className="text-[22px]">{x.name}</strong><p><strong>Brings:</strong> {x.offers}</p><p><strong>Needs:</strong> {x.wants}</p>{x.idea ? <p>{x.idea}</p> : null}<details className="mt-3"><summary className="font-extrabold">Write to {x.name.split(" ")[0]}</summary><div className="mt-3"><ActionForm action={messageAction} submit="Send" clearOnOk fields={[ev, { name: "to", label: "", type: "hidden", defaultValue: x.profileId }, { name: "message", label: "Message", type: "textarea", rows: 3 }]} /></div></details></li>)}</ul> : <p className="card">Nobody has posted yet. Go first: it is the fastest way to be found.</p>}</div></Section>
    </main></>;
}
