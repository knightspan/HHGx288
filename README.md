# Hacker House Gurgaon × Two88

The website and event tools for three kinds of event: a builder meetup, a one-day hackathon and a 48-hour hacker house. One codebase, one database, one admin area. **Adding the next event needs no code.**

## Run it on your machine

You need [Node 24](https://nodejs.org) and [pnpm 12](https://pnpm.io/installation). You do not need Docker, Postgres or any account.

```bash
pnpm install
pnpm run setup     # makes .env.local, a local database and demo data
pnpm dev           # http://localhost:3000
```

Then open **http://localhost:3000/dev**. It lets you try the site as an admin, volunteer, judge, reviewer, applicant or guest. Every email the site "sends" appears at `/dev/inbox`. Payments use a pretend window, and no money moves.

`pnpm run setup` needs the word `run`: `pnpm setup` is pnpm's own command.

## Everyday commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the local database, applies migrations, runs the site |
| `pnpm typecheck` · `pnpm lint` | Static checks |
| `pnpm test` | Unit and database tests. Uses its own throwaway databases. |
| `pnpm test:e2e` | Builds the site and drives it in Chrome, with its own database on port 3100 |
| `pnpm db:reset` | Wipes the **local** database. Refuses to touch any other. |
| `pnpm db:seed` | Adds the three real events as drafts |
| `pnpm db:seed:demo` | Adds 120 fake people, 60 applications and 12 projects. Blocked in production. |
| `pnpm db:generate` | Makes a migration after you change `src/db/schema.ts` |
| `pnpm make-admin you@example.com` | Makes somebody an admin |

## Who can do what

Nobody needs an account to browse, RSVP, apply, pay, team up or submit.

| Way in | How | What it opens |
| --- | --- | --- |
| Visitor | Just open the site | Public pages, RSVP and application forms |
| Guest | The private link in any email from us | That person's own pass, team, project and data |
| Helper | A link an organiser makes | One role at one event, until two days after it ends |
| Member | An email link, Google or GitHub | Their own things, plus any role they were given |

| Role | Sees and does |
| --- | --- |
| Admin | Everything except incident reports. Sends refunds, gives the organiser role. |
| Organiser | Everything for their own events |
| Reviewer | Applications without names, emails, cities or photos |
| Judge | The projects assigned to them |
| Mentor | Teams, progress reviews and their bookings |
| Volunteer | Names and tickets at the door. No phone numbers, allergies or reports. |
| Safety contact | Incident reports |

## Where things are

```
src/app/(site)     public pages, sign-in, my pass
src/app/work       phone tools for crew: door, judging, reviews, mentoring, safety, shifts
src/app/admin      the admin area
src/app/stage      full-screen demo mode
src/app/api        webhooks, scheduled job, door sync, exports
src/lib/domain     pure rules: states, scoring, pairing. No database, fully tested.
src/lib/services   everything that changes data. Permission checks live here.
src/adapters       the outside world: email, payments, storage, bot check, rate limits
src/db             schema, client, starting events, demo data
drizzle            migrations. 0001_security.sql holds every row-level security rule.
src/components/art the truck, skyline, paddles and patterns, all server-rendered SVG
```

Three rules hold the system together:

1. **Every query runs as somebody.** `asActor` switches Postgres to a limited role, so row-level security applies even if a page forgets a check. `asSystem` skips it, and only runs after a permission check.
2. **Application states change in one place**, `moveApplication`. The database rejects any other route.
3. **A payment is real only when a signed webhook says so.** The browser's success message changes nothing.

## Read next

- [Admin guide](docs/ADMIN-GUIDE.md): run a meetup, hackathon or hacker house. No technical knowledge needed.
- [Event-day checklist](docs/EVENT-DAY.md): what to do, and what to do when the internet, power or site fails
- [Deploy](docs/DEPLOY.md): put it online, with backup and restore
- [Playbook](docs/PLAYBOOK.md): the plan for each event, and who we learned from
- [Plan](docs/PLAN.md): schema, routes, risks and open questions
- [Decisions](docs/DECISIONS.md): what we chose and why
