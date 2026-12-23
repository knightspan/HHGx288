# Plan

What we built, how it fits together, what could go wrong, and what only the owner can decide. The full specification is [PROMPT.md](../PROMPT.md). Choices along the way are in [DECISIONS.md](DECISIONS.md).

## The shape of it

One Next.js app and one Postgres database. Three event types share the same tables and pages. Switches on each event (`events.settings`) decide which parts appear, so a new event is a form, not a code change.

```
browser ──> Next.js page or action ──> service (checks permission, does the work)
                                          ├─ asActor   limited role, row-level security on
                                          └─ asSystem  after a permission check only
                                                │
                                             Postgres ──> email outbox ──> Resend
Razorpay, Resend ──> signed webhooks ──────────┘
a schedule ──> /api/cron/tick ─────────────────┘
```

## Database

| Group | Tables |
| --- | --- |
| People and access | `profiles`, `profile_skills`, `consents`, `access_tokens`, `event_roles` |
| Events | `events`, `event_private` (Wi-Fi, help contacts), `tracks`, `sessions`, `challenges`, `event_people`, `faqs`, `announcements` |
| Coming to an event | `registrations`, `tickets`, `check_ins`, `check_in_conflicts`, `waitlist_offers`, `demo_proposals` |
| Applications | `applications`, `application_reviews`, `application_decisions` |
| Money | `payments`, `refunds`, `webhook_events`, `budget_lines` |
| Building | `teams`, `team_members`, `team_invites`, `team_posts`, `projects`, `project_media`, `pledges` |
| Judging | `rubric_criteria`, `judge_assignments`, `judge_conflicts`, `scores`, `awards` |
| The weekend | `logistics`, `rooms`, `bed_assignments`, `meals`, `meal_checks`, `progress_reviews`, `mentor_slots`, `mentor_bookings`, `doubles_entries`, `open_tables`, `crew_shifts`, `crew_shift_claims`, `go_no_go_items` |
| Safety | `incidents`, `incident_notes` |
| Partners | `partners`, `partner_contacts`, `partner_enquiries`, `sponsorships`, `deliverables` |
| After | `feedback`, `certificates` |
| Running the system | `email_templates`, `email_log`, `audit_log`, `rate_limits`, `job_runs` |

Rules the database itself enforces, whatever the code does:

- Row-level security is on for every table. A test fails if a new table forgets it.
- An application's status can only change through the state module.
- One seat for each person at each event, and never more beds than a room has.
- A payment and a webhook are each recorded once.
- Submissions are refused after the deadline, by the database's clock.

## Routes

| Who | Address | What |
| --- | --- | --- |
| Everyone | `/` · `/events` · `/events/[slug]` | Homepage, all events, one event |
| | `/events/[slug]/apply` | RSVP or application |
| | `/events/[slug]/live` · `/projects` | Live page, projects and results |
| | `/projects/[slug]` · `/builders` · `/builders/[handle]` | A project, the opt-in directory, a builder |
| | `/venue` · `/partners` · `/playbook` · `/about` · `/faq` | |
| | `/code-of-conduct` · `/privacy` · `/terms` · `/refunds` | |
| | `/certificates/[code]` · `/signin` · `/unsubscribe` | |
| Pass link or signed in | `/me` · `/me/[slug]` | My events, my pass and QR |
| | `/me/[slug]/logistics` · `/feedback` · `/events/[slug]/team` | |
| Crew | `/work` · `/work/[slug]/…` | `door`, `review`, `judge`, `mentor`, `safety`, `shifts` |
| Organiser, admin | `/admin/…` | Events, people, partners, email, exports, log |
| | `/stage/[slug]` | Demo mode for the big screen |
| Machines | `/api/webhooks/razorpay` · `/resend` | Signed webhooks |
| | `/api/cron/tick` · `/api/health` · `/api/door/[slug]` | Timed jobs, monitoring, door sync |
| Development only | `/dev` · `/dev/inbox` | Try each role, read captured email |

## Components

| Folder | What is in it |
| --- | --- |
| `components/art` | The approved truck, skyline, metro, sun, paddles, lotus, pattern bands, plates, horn, HH and Two88 marks. Drawn on the server. `motion.tsx` is the only part that sends code to the browser. |
| `components/ui` | One form system for the whole site, buttons, notices, the loading bar |
| `components/site` | Header and footer, tickets, project cards and editor, payment button |
| `components/crew` | The offline door, demo mode |
| `components/admin` | Tiles, tables, tabs, bulk actions |

## Main risks

| Risk | What we did | What is left |
| --- | --- | --- |
| The venue is not approved for people sleeping overnight | Applications cannot open without a named confirmation | **Owner: get it in writing** |
| No signal in the basement | The door works offline, and a paper list is one click away | Test on real phones in the real room |
| Two people get the last place | The event row is locked, and tests race people for one place | |
| Somebody is charged without a seat | Only signed webhooks confirm a seat. Late money is marked for refund. | Test with real Razorpay test keys |
| Private details leak | Row-level security, narrow roles, a log of exports, deletion after 30 days | A lawyer reads the privacy page |
| Judging feels unfair | Three judges for each project, corrected scores, conflicts, and people decide | Enough judges |
| Free events lose guests | Reminders, one-tap cancelling, a waitlist that moves by itself | |
| Email goes to spam | SPF, DKIM and DMARC steps in [DEPLOY.md](DEPLOY.md) | Verify the domain two weeks before the first event |
| One person knows how it all works | The guides, and this page | Name a second person |

## Questions only the owner can answer

They are in one place, each with a recommended answer: [Needs an owner's yes or no](DECISIONS.md#needs-an-owners-yes-or-no).

## What came next in the plan, and is not built

- WhatsApp messages. Email covers every step, and WhatsApp needs a paid provider and consent.
- An app in the app stores. The site works from the home screen.
- Automatic selection of people or winners. We chose not to.
