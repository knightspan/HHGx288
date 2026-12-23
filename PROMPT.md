# Build prompt: Hacker House Gurgaon × Two88

You are the lead full-stack engineer for Hacker House Gurgaon (HHG), a builder community in India hosted with Two88, a pickleball club at 288, Sector 45, Gurugram. Build the complete production website and the system that runs its events.

The platform runs three kinds of event:

1. **Meetup:** a 3-hour evening for about 50 people. RSVP, demos, networking.
2. **Hackathon:** one day, about 50 people, teams of 1–3. Submissions and judging.
3. **Hacker house:** 48 hours, 50 selected builders. Applications, deposits, beds, meals, progress reviews, demo night.

One codebase, one database and one admin area run all three. Adding the next event must need no code.

## 1. Files you start with

| File | Use |
| --- | --- |
| `design-reference/hacker-house-gurgaon.html` | The approved homepage. This is the source of truth for look, copy, illustration and motion. |
| `design-reference/logos/` | HHG logo and mark, light and dark, SVG and PNG |
| `design-reference/logos/two88-logo.png` | Two88's own logo. Never redraw, recolour or distort it. |
| `design-reference/illustrations-source.py` | The script that drew the truck, skyline, paddles, lotus and borders. Read it to turn them into components. Do not run it. |
| `CLAUDE.md` | Working rules for this repo |

Open the HTML in a browser, at desktop and at 390 px wide, before you write any UI. Port it faithfully. Do not redesign it.

## 2. Stack

Use the latest stable version of each, and check its current docs before you write integration code.

- **App:** Next.js (App Router), TypeScript in strict mode, React Server Components by default
- **Styling:** Tailwind CSS with the design tokens in section 9
- **Database, auth, file storage:** Supabase, in the Mumbai region
- **Database access:** Drizzle ORM with SQL migrations committed to the repo
- **Validation:** Zod schemas shared by forms and server code
- **Email:** Resend with React Email templates
- **Payments:** Razorpay, for refundable deposits
- **Bot protection:** Cloudflare Turnstile on public forms
- **Rate limits:** Upstash Redis, or a Postgres table if no Upstash keys are set
- **Hosting:** Vercel, with Vercel Cron for scheduled jobs
- **Errors:** Sentry
- **Tests:** Vitest for logic, Playwright for flows

Put Resend, Razorpay, Turnstile and Sentry behind small adapter modules. Each needs a local fake, so the whole app runs with only a database. When a key is missing in development, log what would have been sent.

## 3. Roles

| Role | Can do |
| --- | --- |
| Visitor | Browse, RSVP, apply, enquire about partnership |
| Member | Manage own profile, tickets, applications, team and projects |
| Volunteer | Check people in at events they are assigned to. Sees name, ticket type and check-in status only. |
| Reviewer | Score applications assigned to them, blind |
| Judge | Score projects assigned to them |
| Organiser | Run everything for events they are assigned to |
| Admin | Everything, including roles, payments, exports and settings |

Volunteer, reviewer, judge and organiser are granted per event. One person can hold several roles. A judge cannot compete in the same event. Check permissions on the server for every read and write, and back them with Supabase row-level security.

Sign-in: email magic link and Google. Add GitHub sign-in as an option. No passwords.

## 4. Public site

| Route | Content |
| --- | --- |
| `/` | The approved homepage. Event dates, statuses, partners and mentors come from the database. |
| `/events` | Upcoming and past events, filter by type and status |
| `/events/[slug]` | Event page. Layout adapts to type (section 5). |
| `/events/[slug]/apply` | RSVP or application, depending on the event |
| `/events/[slug]/live` | Live schedule, announcements, Wi-Fi and help contacts. Event Wi-Fi details show only to checked-in people. |
| `/events/[slug]/projects` | Submitted projects, public once the event ends |
| `/projects/[slug]` | Project page: team, demo video, links, screenshots, awards |
| `/builders` and `/builders/[handle]` | Opt-in public directory. Hidden by default. |
| `/partners` | Packages and an enquiry form |
| `/venue` | Two88, floor plan, directions, parking, accessibility |
| `/about`, `/faq`, `/code-of-conduct`, `/privacy`, `/terms`, `/refunds` | Text pages. Draft the legal ones and mark them DRAFT, FOR LEGAL REVIEW. |
| `/me` | Member dashboard: tickets, applications, team, projects, certificates, profile, privacy controls |
| `/admin` | Organiser and admin area (section 6) |

Every event page has: status, date in IST, place, capacity, schedule, tracks, people, partners, FAQs, code of conduct link, add to calendar (`.ics` and Google), share button, and one main action whose label follows the event's status.

Event status: `draft → announced → open → closed → live → ended → archived`, plus `cancelled`. Only `draft` is hidden. The status controls every button and form on the page.

## 5. Event features

### 5.1 Shared by every event

- Tickets with a QR code. The QR holds a random token, not personal data. A ticket can be checked in once.
- Capacity limits enforced in a database transaction, so two people can never take the last place.
- Waitlist. When someone cancels, the next person gets an offer that expires after a time the organiser sets. The default is 24 hours.
- Announcements to everyone, or to one group, by email and on the live page.
- Schedule with sessions, rooms, speakers and tracks.
- Feedback form emailed after the event.
- Attendance certificate as a PDF, with a public page that verifies it.

### 5.2 Meetup

- RSVP in under a minute: name, email, phone, city, one line on what they are building.
- Optional demo proposal: title, two sentences, link. Organisers pick the five demo slots.
- Automatic confirmation until full, then waitlist.
- Reminders 3 days and 3 hours before, each with a one-tap "I can't come" link that frees the place.
- After repeated no-shows, future RSVPs need approval. The organiser sets the number.

### 5.3 Hackathon

Everything in 5.1, plus:

- **Entry:** solo or team. A captain creates a team and shares an invite code. Team size is 1–3 and set per event.
- **Find a team:** opt-in board showing skills wanted and skills offered. Contact goes through the site and never exposes email or phone.
- **Tracks and challenges:** partners can own a challenge with its own brief and prize.
- **Submission:** title, one-line summary, description, track, demo link, repo link, video link, up to 5 screenshots, and what existed before the event. Autosave drafts. Lock at the deadline using server time. Organisers can extend for one team or for all, and every extension is logged.
- **Judging:** weighted rubric, set per event. Default weights: works live 35, useful to someone 25, technical depth 25, craft 15.
  - Assign at least 3 judges to each project and balance the load.
  - Judges declare conflicts and are never shown those projects.
  - Adjust for harsh and generous judges by normalising each judge's scores. Show raw and adjusted ranks side by side.
  - Organisers confirm the finalists. The system never announces a winner by itself.
- **Demo mode:** a full-screen presenter view with team name, order and a countdown.
- **Results:** awards published in one action, then shown on project and builder pages.

### 5.4 Hacker house

Everything in 5.1 and 5.3, plus:

- **Application**, matching the site's promise of "one link, one sentence, two minutes":
  - Link to one thing you built
  - What was hard about it, in up to 80 words
  - What you will ship in 48 hours, in up to 80 words
  - Solo or with named teammates
  - City, whether they need a bed, whether they need the deposit waived
  - Confirmation of age 18 or over
  - Do not ask for college, CV, employer, follower count or photo.
- **Blind review:** reviewers see the build link and the answers. Name, email, city and photo stay hidden until a decision is final. Tell reviewers that a build link may itself reveal identity.
  - Two reviewers score each application from 1 to 5 on: it works, it was hard, the plan is realistic.
  - A gap of 2 or more in the total sends it to a third reviewer.
  - Private notes and tags. Bulk accept, waitlist and decline with an email preview first.
- **Confirming a seat:** accepted people have 72 hours to pay the ₹500 deposit or receive a waiver. If they do not, the seat goes to the waitlist. Charge nobody before they are accepted.
- **Logistics form after confirmation:** arrival and departure, bed needed, food choice, allergies, T-shirt size, emergency contact, access needs.
- **Beds:** organisers create rooms and assign people. Support women-only rooms and roommate requests. Never assign automatically.
- **Meals:** headcount per meal and food type, exportable for the kitchen. Meal check-off by QR.
- **Pledge wall:** on Friday each team posts one sentence saying what it will ship. It appears on the live page.
- **Progress reviews:** three checkpoints with a mentor, a red, amber or green status, and a blocker field. Organisers see who is stuck.
- **Mentor booking:** 20-minute slots, one active booking per team.
- **Doubles hour:** pickleball sign-up, random pairs, simple bracket.
- **Help and incidents:** a help button on the live page. Incident reports go only to named safety contacts, are never visible to volunteers, and keep an audit trail.
- **Go or no-go panel:** a private checklist showing sponsor money committed, safe occupancy confirmed, application count, network test passed and operations lead named. A hacker house cannot move to `open` until occupancy is confirmed, or an admin overrides it with a written reason.

## 6. Admin area

Design it for a laptop at a desk and a phone at the door.

- **Overview:** per event, show applications, confirmed, waitlist, checked in, deposits held and refunds due.
- **Events:** create, duplicate and edit events, schedule, tracks, rubric, questions, capacity, deposit and email text. Duplicating last month's meetup should take under a minute.
- **People:** search, filter, full history per person, merge duplicates.
- **Applications:** table and card views, reviewer assignment, scoring progress, bulk decisions.
- **Check-in:** camera QR scanner and name search. It must work with weak or no internet, because the venue is a basement. Cache the guest list on the device, queue check-ins offline, sync when back online, and flag conflicts. Clear the cached list when the event ends.
- **Judging, beds, meals, reviews, mentors:** the screens described in section 5.
- **Partners:** a pipeline from `lead → contacted → proposal → committed → paid → lost`, with package, amount, contact, logo and deliverables. Show committed money against the event's budget target.
- **Budget:** planned and actual cost per line, per event.
- **Email:** templates, preview, test send, scheduled send, delivery and bounce log.
- **Exports:** CSV of any table. Log who exported what.
- **Audit log:** every decision, refund, role change, override and export, with who and when.

## 7. Data model

Design the schema from this outline. Use UUID keys, `timestamptz` in UTC, foreign keys, and check constraints. Store money as integer paise. Show all times in Asia/Kolkata.

- **People:** `profiles`, `profile_skills`, `event_roles`, `consents`
- **Events:** `events` (type, status, capacity, deposit, settings as validated JSON), `sessions`, `tracks`, `challenges`, `event_people` (speakers, mentors, judges), `faqs`, `announcements`
- **Entry:** `registrations`, `tickets`, `check_ins`, `waitlist_offers`, `demo_proposals`
- **Applications:** `applications`, `application_reviews`, `application_decisions`
- **Teams and projects:** `teams`, `team_members`, `team_invites`, `projects`, `project_media`, `pledges`
- **Judging:** `rubric_criteria`, `judge_assignments`, `judge_conflicts`, `scores`, `awards`
- **House:** `logistics`, `rooms`, `bed_assignments`, `meals`, `meal_checks`, `progress_reviews`, `mentor_slots`, `mentor_bookings`, `doubles_entries`, `incidents`, `go_no_go_items`
- **Money:** `payments`, `refunds`, `webhook_events`, `budget_lines`
- **Partners:** `partners`, `partner_contacts`, `sponsorships`, `deliverables`, `partner_enquiries`
- **System:** `email_log`, `feedback`, `certificates`, `audit_log`

Application states: `draft → submitted → in_review → accepted | waitlisted | declined`. From `accepted`: `confirmed | expired | withdrawn`. From `confirmed`: `checked_in | no_show | cancelled`. Put these transitions in one tested module. No other code may change a state directly.

Constraints the database itself must enforce: one application per person per event, one team per person per event, one score per judge per project per criterion, one check-in per ticket.

## 8. Money, email, privacy and security

**Payments**

- Create orders on the server. Mark a payment as paid only after a verified Razorpay webhook. Never trust the browser's success message.
- Webhooks are idempotent: store each event ID and ignore repeats.
- Refund deposits in a batch after check-in. An admin reviews the list and confirms before any refund is sent.
- Reconcile payments daily and report mismatches.
- Use Razorpay test mode until I say otherwise. Never handle or store card details.

**Emails** (short, plain, in the site's voice): sign-in link, RSVP confirmed, waitlisted, place offered, application received, accepted, declined, deposit received, deposit reminder, logistics form, event reminder, announcement, submission received, results, refund sent, feedback, certificate. Separate essential email from marketing email. Marketing needs opt-in and one-tap unsubscribe.

**Privacy.** Design for India's Digital Personal Data Protection Act.

- Say why each field is collected, next to the field.
- Record consent with its time and version. Never pre-tick a box.
- Restrict allergies, access needs and emergency contacts to organisers of that event, and delete them 30 days after it ends.
- Members can download their data and delete their account.
- Never share attendee details with a partner without separate opt-in consent for that partner.
- Under-18s cannot apply for overnight events. For daytime events, collect guardian consent offline and record only that it was received.

**Security**

- Validate every input on the server. Check ownership on every record access.
- Rate-limit sign-in, forms, invite codes and check-in.
- Uploads: allow only image types, limit size, strip location metadata, serve private files through short-lived signed links.
- Sanitise user text. Allow only `https` links and open them with `rel="noopener noreferrer nofollow"`.
- Set a content security policy and standard security headers.
- Keep secrets only in environment variables. Commit an `.env.example` with a comment on where to get each value.

## 9. Design system

Port the approved page into components: `Truck`, `Skyline`, `Metro`, `PickleballSun`, `Paddle`, `Rally`, `Lotus`, `PatternBand`, `Milestone`, `NumberPlate`, `CrownPanel`, `Medallion`, `HornButton`, `HHMark`, `HHLockup`, `Two88Logo`.

| Token | Value | Use |
| --- | --- | --- |
| night | `#11143F` | Main dark ground |
| night-2 | `#1B1F5C` | Rays, second dark |
| ink | `#0A0C2A` | Outlines, dark text |
| vermilion | `#C42810` | Truck, key sections |
| marigold | `#FFB81F` | Main action, sun |
| orange | `#F2682A` | Skyline ground, accents |
| peacock | `#00656B` | Section ground |
| aqua | `#3FBDB4` | Second accent |
| rose | `#FFD2C4` | Light section ground |
| ivory | `#FFF6E8` | Light text, light ground |

- **Type:** Rozha One for headings, in Latin and Devanagari. Mukta for everything else, weights 400, 700 and 800. Load both with `next/font`.
- **Shape:** 4–8 px ink outlines, 14–22 px corners, patterned bands between major sections.
- **Voice:** highway truck slogans meet pickleball. Confident, warm and short. Keep the approved lines, including "Ship OK Please", "Dink. Drive. Deploy.", "We read builds, not bios" and "48 hours is 2,880 minutes. That is 288, ten times over." Forms, errors, payments, safety and legal pages use plain language with no jokes.
- **Admin:** same colours and fonts, much calmer. Light ground, dense tables, no illustration.
- **Motion:** keep the building pop-ups on scroll, moving metro, paddle rally, chasing bulbs, horn and rolling ball. Animate only `transform` and `opacity`. Pause loops that are off screen. With reduced motion on, show everything finished and still. Content must be visible if JavaScript fails.
- **Sound:** the horn plays only on click.
- **States:** design loading, empty, error, success and closed states for every screen.
- **Accessibility:** WCAG 2.2 AA. Full keyboard use, visible focus, labelled fields, errors announced, 44 px touch targets, contrast checked. Mark Hindi text with `lang="hi"`.
- **Performance on a mid-range Android phone over 4G:** LCP under 2.5 s, INP under 200 ms, CLS under 0.1. Keep illustrations as SVG in server components, and send JavaScript only for parts that need it.

SEO: metadata per page, `Event` structured data, sitemap, robots, and a generated share image for each event and project in the truck-art style.

## 10. Starting content

Seed these as `draft` events. The dates and numbers are proposals and must stay editable in admin.

| Event | Date | Capacity | Deposit |
| --- | --- | --- | --- |
| Builder meetup | Sat 30 January 2027, 4–7 pm | 50 | None |
| One-day hackathon | Sat 20 February 2027, 9 am–9 pm | 50 | None |
| Hacker House Gurgaon | Fri 12 March 6 pm to Sun 14 March 6 pm, 2027 | 50 | ₹500, refundable |

House applications open on 30 January and close on 21 February 2027. Hackathon and house tracks: AI agents and apps; developer tools and infrastructure; hardware, robotics and sport tech. Take the house schedule and FAQs from the approved HTML.

For demos, seed 120 obviously fake people, 60 applications and 12 projects. Use `example.com` emails. Block the demo seed in production.

Do not invent partners, mentors, prizes, testimonials, attendance numbers or photos. Hide a section that has no real content, or show a labelled placeholder in development only.

## 11. Build order

Work in phases. Each must be deployable and useful alone. Stop after each one, show me what works and wait for my go-ahead.

| Phase | Build | Finish by | Done when |
| --- | --- | --- | --- |
| 0. Plan | Read the files. Write `docs/PLAN.md` with schema, routes and open questions. | Day 1 | I approve the plan |
| 1. Site | Project setup, design system, homepage, event, venue, partner and text pages | 3 January | Homepage matches the HTML on desktop and phone |
| 2. Meetup | Sign-in, RSVP, waitlist, tickets, emails, admin events and people, check-in | 10 January | A person can RSVP, get a QR and be checked in with the network off |
| 3. Applications | Application form, blind review, decisions, deposits, refunds | 27 January | A test applicant goes from apply to paid seat to refund in test mode |
| 4. Hackathon | Teams, submissions, judging, demo mode, results, project pages | 13 February | A full mock hackathon with 12 teams produces checked rankings |
| 5. House | Logistics, beds, meals, pledges, reviews, mentors, live page, incidents, go or no-go | 5 March | A mock weekend runs from a phone without touching the database |
| 6. After | Certificates, feedback, builder directory, partner pipeline, budget, exports | April | An organiser can close an event and duplicate it |

If time runs short, cut from the bottom of a phase. Never cut permissions, payment verification, privacy or check-in.

## 12. Tests that must exist

- Two people claiming the last place at the same moment: exactly one gets it
- Waitlist offer expires and moves to the next person
- Every allowed and forbidden application state change
- The same webhook delivered twice records one payment
- A webhook with a bad signature is rejected
- A reviewer's API response contains no name, email, city or photo before the decision is final
- A volunteer cannot read allergies, incidents or phone numbers
- One member cannot open another member's application by changing the URL
- A late submission is refused by server time, even if the device clock is wrong
- Judge normalisation gives the expected order on a fixed example
- Offline check-ins sync without duplicates
- Full browser flows for RSVP, application with deposit, and submission with judging
- An automated accessibility check on every public page

## 13. What to deliver

- Working code, committed in small, clear steps
- `README.md`: set up from zero to running locally in under 15 minutes
- `docs/ADMIN-GUIDE.md`: how to run a meetup, hackathon and hacker house, for a non-technical organiser
- `docs/DEPLOY.md`: Supabase, Vercel, domain, email DNS and Razorpay setup, with backup and restore steps
- `docs/EVENT-DAY.md`: checklist, including what to do if the internet, power or site fails

## 14. Start now

Do phase 0 only. Read `CLAUDE.md` and everything in `design-reference/`. Then write `docs/PLAN.md` covering the schema, the route map, the component list, the main risks, and the questions only I can answer. Give a recommended answer for each question. Then stop and wait for me.
