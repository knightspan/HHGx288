import { eq, inArray, sql } from "drizzle-orm";
import { databaseIsLocal, env, isProduction } from "../lib/env";
import { settingsFor } from "../lib/event-settings";
import { newToken, readableCode, sha256 } from "../lib/tokens";
import { asSystem } from "./client";
import * as s from "./schema";
import { eventBySlug, seedBase } from "./seed";

/* Obviously fake people on example.com, so every screen has something in it. Never runs in production. */
const pick = <T,>(xs: readonly T[], i: number) => xs[i % xs.length]!;
const CITIES = ["Demo Nagar", "Testpur", "Sampleabad", "Mockgaon", "Placeholder City"];
const THINGS = ["a queue that never drops a job", "a line judge made from an old phone", "a spreadsheet that argues back", "a bot for hostel laundry slots", "a kernel module for fun", "a map of every chai stall", "a tiny database", "a drone that follows a ball"];

export async function seedDemo() {
  if (isProduction) throw new Error("The demo seed is blocked in production.");
  /* A laptop is in development mode even when DATABASE_URL points at the live database. */
  if (!databaseIsLocal && env.APP_ENV !== "preview") throw new Error("This database is not on your machine. For a preview database, set APP_ENV=preview first. Never do this with the live one.");
  await seedBase();
  await asSystem(async (tx) => {
    if ((await tx.select().from(s.profiles).where(eq(s.profiles.email, "demo.admin@example.com"))).length) return;
    const people = await tx.insert(s.profiles).values([
      { email: "demo.admin@example.com", name: "Demo Admin", isAdmin: true, emailVerifiedAt: new Date() },
      { email: "demo.organiser@example.com", name: "Demo Organiser", emailVerifiedAt: new Date() },
      ...Array.from({ length: 118 }, (_, i) => ({ email: `demo.person${i + 1}@example.com`, name: `Demo Person ${i + 1}`, phone: `90000${String(i + 1).padStart(5, "0")}`, city: pick(CITIES, i), ...(i < 14 ? { handle: `demo-${i + 1}`, isPublic: true, bio: `Placeholder builder. Making ${pick(THINGS, i)}.` } : {}) })),
    ]).returning();
    const [admin, organiser] = people as [typeof people[number], typeof people[number]]; const P = people.slice(2);
    await tx.insert(s.profileSkills).values(P.slice(0, 14).flatMap((p, i) => [{ profileId: p.id, skill: pick(["Rust", "Design", "Firmware", "Python", "Go"], i) }, { profileId: p.id, skill: pick(["Product", "ML", "Frontend"], i) }]));
    const [meetup, hack, house] = [await eventBySlug(tx, "builder-meetup-january-2027"), await eventBySlug(tx, "one-day-hackathon-february-2027"), await eventBySlug(tx, "hacker-house-march-2027")];
    await tx.update(s.events).set({ status: "open", budgetTargetPaise: 30_000_000, applyOpensAt: new Date(Date.now() - 86_400_000) }).where(eq(s.events.id, house.id));
    await tx.update(s.events).set({ status: "open" }).where(eq(s.events.id, meetup.id));
    await tx.update(s.events).set({ status: "open" }).where(eq(s.events.id, hack.id));
    await tx.update(s.goNoGoItems).set({ done: true, detail: "Demo data" }).where(sql`${s.goNoGoItems.eventId} = ${house.id} and ${s.goNoGoItems.key} = 'safe_occupancy'`);
    for (const e of [meetup, hack, house]) {
      await tx.insert(s.eventRoles).values([{ eventId: e.id, profileId: organiser.id, role: "organiser" as const }, { eventId: e.id, profileId: P[110]!.id, role: "volunteer" as const }, { eventId: e.id, profileId: P[111]!.id, role: "safety" as const }]);
      await tx.insert(s.eventPrivate).values({ eventId: e.id, wifiName: "DEMO-WIFI", wifiPassword: "not-a-real-password", helpContacts: "Demo Organiser, at the café counter" });
    }
    const place = async (eventId: string, profileId: string, status: "confirmed" | "waitlisted" | "checked_in", i: number) => {
      const [r] = await tx.insert(s.registrations).values({ eventId, profileId, status, building: pick(THINGS, i), waitlistedAt: status === "waitlisted" ? new Date(Date.now() - (100 - i) * 60_000) : null }).returning();
      if (status === "waitlisted") return;
      const code = newToken(18);
      const [t] = await tx.insert(s.tickets).values({ eventId, profileId, registrationId: r!.id, code, codeHash: sha256(code) }).returning();
      if (status === "checked_in") await tx.insert(s.checkIns).values({ eventId, ticketId: t!.id, clientId: crypto.randomUUID(), scannedAt: new Date() });
    };
    /* The meetup still has a few places. The hackathon is full, with a waitlist. Two people have missed events before, so they need approval. */
    for (let i = 0; i < 44; i++) await place(meetup.id, P[i]!.id, "confirmed", i);
    for (let i = 0; i < 54; i++) await place(hack.id, P[i]!.id, i < 50 ? "confirmed" : "waitlisted", i);
    await tx.insert(s.registrations).values([112, 113].map((n) => ({ eventId: meetup.id, profileId: P[n]!.id, status: "pending" as const, building: pick(THINGS, n) })));
    await tx.update(s.profiles).set({ noShowCount: 2 }).where(inArray(s.profiles.id, [P[112]!.id, P[113]!.id]));
    await tx.insert(s.demoProposals).values(P.slice(0, 7).map((p, i) => ({ eventId: meetup.id, profileId: p.id, title: `Demo ${i + 1}: ${pick(THINGS, i)}`, summary: "Placeholder proposal. It runs, and it will be shown live.", link: "https://example.com/build" })));

    /* A finished hackathon, so projects, judging and results have something to show. */
    const past = new Date(Date.now() - 20 * 86_400_000), pastEnd = new Date(past.getTime() + 12 * 3_600_000);
    const [old] = await tx.insert(s.events).values({ slug: "demo-hackathon", type: "hackathon", status: "ended", title: "Demo hackathon", tagline: "Placeholder event with fake teams, for trying the system.", pitch: "This event is demo data. None of these people or projects are real.", startsAt: past, endsAt: pastEnd, submissionsCloseAt: new Date(pastEnd.getTime() - 9e6), capacity: 50, settings: settingsFor("hackathon") }).returning();
    const criteria = await tx.insert(s.rubricCriteria).values([["Works live", 35], ["Useful to someone", 25], ["Technical depth", 25], ["Craft", 15]].map(([name, weight], sort) => ({ eventId: old!.id, name: String(name), weight: Number(weight), sort }))).returning();
    const judges = P.slice(100, 105);
    await tx.insert(s.eventRoles).values([...judges.map((j) => ({ eventId: old!.id, profileId: j.id, role: "judge" as const })), { eventId: old!.id, profileId: organiser.id, role: "organiser" as const }, ...judges.map((j) => ({ eventId: hack.id, profileId: j.id, role: "judge" as const })),
      ...P.slice(105, 109).map((r) => ({ eventId: house.id, profileId: r.id, role: "reviewer" as const })), { eventId: house.id, profileId: P[109]!.id, role: "mentor" as const }]);
    const oldTracks = await tx.insert(s.tracks).values(["AI agents and apps", "Developer tools and infrastructure", "Hardware, robotics and sport tech"].map((name, sort) => ({ eventId: old!.id, name, sort }))).returning();
    const projectIds: string[] = [];
    for (let t = 0; t < 12; t++) {
      const members = P.slice(t * 3, t * 3 + (t % 3) + 1);
      for (const m of members) await place(old!.id, m.id, "checked_in", t);
      const [team] = await tx.insert(s.teams).values({ eventId: old!.id, name: `Demo Team ${t + 1}`, captainId: members[0]!.id, tableNumber: t + 1 }).returning();
      await tx.insert(s.teamMembers).values(members.map((m) => ({ eventId: old!.id, teamId: team!.id, profileId: m.id })));
      await tx.insert(s.teamInvites).values({ teamId: team!.id, code: readableCode() });
      const [p] = await tx.insert(s.projects).values({ eventId: old!.id, teamId: team!.id, slug: `demo-project-${t + 1}`, title: `Demo project ${t + 1}`, summary: `Placeholder: ${pick(THINGS, t)}.`, description: "This project is demo data. It exists so the page has something to lay out.\n\n## What it does\n- One placeholder thing\n- Another placeholder thing", trackId: pick(oldTracks, t).id, demoUrl: "https://example.com/demo", repoUrl: "https://example.com/repo", existedBefore: "Nothing", aiUse: "Placeholder text.", submittedAt: new Date(pastEnd.getTime() - 1e7) }).returning();
      projectIds.push(p!.id);
      for (let j = 0; j < 3; j++) {
        const judge = pick(judges, t + j);
        await tx.insert(s.judgeAssignments).values({ eventId: old!.id, judgeId: judge.id, projectId: p!.id, submittedAt: new Date(), note: "Placeholder note." });
        await tx.insert(s.scores).values(criteria.map((c, k) => ({ judgeId: judge.id, projectId: p!.id, criterionId: c.id, value: 1 + ((t * 7 + j * (t % 2) + k * t) % 5) })));
      }
    }
    for (const [i, n] of [4, 7, 2, 6, 9].entries()) await tx.update(s.projects).set({ isFinalist: true, demoOrder: i + 1 }).where(eq(s.projects.id, projectIds[n]!));
    await tx.insert(s.awards).values([{ eventId: old!.id, projectId: projectIds[4]!, title: "Demo award: first", citation: "Placeholder citation.", sort: 1 }, { eventId: old!.id, projectId: projectIds[7]!, title: "Demo award: craft", citation: "Placeholder citation.", sort: 2 }]);
    await tx.update(s.events).set({ resultsPublishedAt: new Date() }).where(eq(s.events.id, old!.id));

    /* 60 applications in every state of review. */
    const status = (i: number) => i < 12 ? "submitted" : i < 40 ? "in_review" : i < 48 ? "accepted" : i < 54 ? "waitlisted" : "declined";
    for (let i = 0; i < 60; i++) {
      const st = status(i), decided = !["submitted", "in_review"].includes(st);
      const [a] = await tx.insert(s.applications).values({ eventId: house.id, profileId: P[36 + i]!.id, status: st, buildLink: `https://example.com/builds/${i + 1}`, hardPart: `Placeholder answer. The hard part of ${pick(THINGS, i)} was making it work twice in a row.`, willShip: `Placeholder plan. Ship ${pick(THINGS, i + 3)} that one stranger can use by Sunday.`, teammates: i % 3 ? "" : "Demo Teammate", city: pick(CITIES, i), needsBed: i % 2 === 0, needsWaiver: i % 9 === 0, isAdult: true, submittedAt: new Date(Date.now() - (60 - i) * 3_600_000), decidedAt: decided ? new Date() : null, confirmBy: st === "accepted" ? new Date(Date.now() + 60 * 3_600_000) : null }).returning();
      if (st !== "submitted") for (let r = 0; r < 2; r++) {
        const v = 1 + ((i * 3 + r * (i % 4)) % 5), done = decided || i % 3 !== 0;
        await tx.insert(s.applicationReviews).values({ applicationId: a!.id, reviewerId: P[105 + ((i + r) % 4)]!.id, ...(done ? { works: v, hard: 3, realistic: Math.max(1, v - 1), submittedAt: new Date(), note: "Placeholder note." } : {}) });
      }
    }
    const mentorDay = new Date(house.startsAt.getTime() + 16 * 3_600_000);
    await tx.insert(s.mentorSlots).values(Array.from({ length: 9 }, (_, i) => ({ eventId: house.id, mentorName: `Demo Mentor ${1 + (i % 3)}`, topic: pick(["Scope", "Infra", "Hardware"], i), startsAt: new Date(mentorDay.getTime() + Math.floor(i / 3) * 1_200_000), room: "Meeting room" })));
    await tx.insert(s.rooms).values([{ eventId: house.id, name: "Demo room 1", beds: 3 }, { eventId: house.id, name: "Demo room 2", beds: 3, womenOnly: true }, { eventId: house.id, name: "Demo room 3", beds: 4 }]);
    const ps = await tx.insert(s.partners).values(["Demo Partner A", "Demo Partner B", "Demo Partner C"].map((name) => ({ name, notes: "Demo data" }))).returning();
    await tx.insert(s.sponsorships).values([{ eventId: house.id, partnerId: ps[0]!.id, stage: "committed" as const, packageName: "Title", amountPaise: 15_000_000 }, { eventId: house.id, partnerId: ps[1]!.id, stage: "proposal" as const, packageName: "Track", amountPaise: 7_500_000 }, { eventId: house.id, partnerId: ps[2]!.id, stage: "lead" as const }]);
    await tx.insert(s.budgetLines).values([["Food", "food", 9_000_000], ["Beds", "beds", 6_000_000], ["Backup internet", "venue", 1_500_000]].map(([label, category, plannedPaise]) => ({ eventId: house.id, label: String(label), category: String(category), plannedPaise: Number(plannedPaise) })));
    void admin;
  });
}
