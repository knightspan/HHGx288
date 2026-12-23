# Decisions

Choices made while building, and why. Each one can change. The **Undo** column says how hard that is.

## Needs an owner's yes or no

These cost money, affect people's privacy or make a promise in public. The build does not depend on the answer, but going live does.

| # | Question | Recommended answer |
| --- | --- | --- |
| 1 | Where do we host? Vercel's free plan is for personal, non-commercial use. This site takes deposits and partner money. | Pay for one Vercel Pro seat before launch, or ask Vercel to confirm in writing that the free plan is allowed. |
| 2 | Supabase's free plan has no automatic backups and pauses quiet projects. | Use Supabase Pro from the week applications open until the last refund. Until then, follow the manual backup in [DEPLOY.md](DEPLOY.md). |
| 3 | Resend's free plan sends 100 emails a day. One batch of 60 decisions plus reminders can pass that. | Upgrade for the months with an event. |
| 4 | Is the refund policy right? The draft says: refunded after check-in, refunded if you cancel before the event starts, kept if you confirm and do not turn up. | Yes, if a lawyer agrees with the wording on `/refunds`. |
| 5 | Which legal entity runs this, and who is the grievance officer? | Name both on `/privacy`, `/terms` and `/refunds` before launch. All three pages carry a "draft for legal review" label. |
| 6 | The code of conduct promises two awake crew and one safety contact every night. | Keep the promise, or change the page. Do not open house applications until names are on the rota. |
| 7 | The partner page describes three packages without prices. | Agree what each one includes before sending the link to a partner. |
| 8 | Safe occupancy of the basement, by day and overnight | Get it in writing. The software will not open a hacker house without it. |
| 9 | Parking, lift, step-free route and toilet facts for the venue page | Walk the building and fill them in. The page says "ask us" until then. |
| 10 | "HHG" is already used by Hacker House Goa. | Always write the full name in public. The site never uses the short form. |

## Product

| Decision | Why | Undo |
| --- | --- | --- |
| Nobody needs an account. RSVP, apply, pay, team up and submit all work from a private link in an email. | The owner asked for optional login. It also removes the biggest drop-off in event sign-up. | Easy |
| Four ways in: visitor, private pass link, signed-in member, helper link | A pass link can do anything for its own person, but never organiser work. A helper link opens one role at one event and dies two days after it. | Medium |
| Organiser, admin and refund powers need a real sign-in | A forwarded email must never hand over other people's data. | Do not |
| Opening a link never changes anything. "Sign me in" and "I can't come" need one tap. | Mail scanners open links. Without this, a virus checker would cancel people's places. | Do not |
| Buttons say "Apply for a seat", not "Apply on Devfolio" | Applications now happen here. | Easy |
| Freed RSVP places go to the next person in line with a time limit. Freed house seats go to the best-scored waitlisted application. | A meetup queue is about order. A house seat is about the review. | Easy |
| Judges' notes reach the team after results are published, without the judge's name | Every team gets feedback, and judges can be honest. | Easy |
| Videos are links, not embedded players | No third-party tracking, and a tighter security policy | Easy |
| Partners get details only from people who said yes to that partner by name | The privacy law asks for this, and so does good manners. | Do not |
| An organiser can correct "missed" to "checked in" after the event | Doors make mistakes. Without this, somebody who came would lose their deposit and certificate. Every correction is logged. | Easy |
| People keep their team page after the event, even if the door missed them | The judges' notes are there. | Easy |
| Phases 1 to 6 were built in one run | The owner asked for that on 23 December 2026, replacing the stop after each phase. | n/a |

## Money

| Decision | Why | Undo |
| --- | --- | --- |
| Without Razorpay keys, a pretend payment window sends signed webhooks to the real endpoint | Tests exercise the same code that real money will use. | Easy |
| `rzp_live_` keys are refused unless `ALLOW_LIVE_PAYMENTS=yes` | A pasted key cannot start taking real money by accident. | Do not |
| Paying after the seat has moved on marks the payment for refund. It does not take the seat back. | Two people must never hold one seat. | Do not |
| Only admins send refunds | Organisers see the list. One person signs it off. | Easy |

## Safety and privacy

| Decision | Why | Undo |
| --- | --- | --- |
| Incident reports open only for named safety contacts. Admins cannot read them. | The spec limits them to named contacts. An admin who needs access gives themselves the role, and the log records it. | Easy |
| Allergies, access needs and emergency contacts are deleted 30 days after the event | Spec | Do not |
| The door list on a volunteer's phone has names and ticket fingerprints only, and deletes itself | A lost phone should leak as little as possible. | Do not |
| Missing and forbidden pages look the same | A guessed address tells you nothing. | Do not |

## Technical

| Decision | Why | Undo |
| --- | --- | --- |
| No `loading.tsx` files. A thin bar shows that the next page is loading. | With a loading file, missing and private pages answered 200 instead of 404. | Easy |
| Links never load the next page early | Next.js does that by default. Here it cost about thirty requests for each page view, and almost every page is made for one person. | Easy |
| A database call inside another one is an error outside production | Enough of them at once would wait for each other forever. The tests now find any new one. | Easy |
| Opening an emailed link ends any earlier session that only typed that address | Nobody can keep a session on somebody else's address by typing it first. | Do not |
| Our own session cookie. Supabase is used only to prove a Google or GitHub address. | Pass links and helper links need the same session as sign-in. One cookie is simpler than two systems. | Medium |
| Row-level security uses an `app_user` role. The server switches to it for each person. Supabase's public Data API is closed. | The same rules hold on a laptop, in tests and in production. | Medium |
| A built copy counts as production unless `APP_ENV` says otherwise, and a public copy never runs in development mode | The `/dev` pages let anybody sign in as an admin. One forgotten setting must not open them. | Do not |
| Database connections to another machine are always encrypted | They carry personal details. | Do not |
| `pnpm make-admin` also prints a link that signs the person in once | Somebody has to get in before email is set up. Only a person who already holds the database password can run it. | Easy |
| Local Postgres comes from the `embedded-postgres` package | No Docker needed, and a new clone runs in minutes. | Easy |
| TypeScript 6, not 7 | The lint and framework tools support it today. | Easy |
| Extra application moves beyond the spec: `waitlisted → accepted`, `waitlisted → declined`, and withdrawing before a decision | Without them a waitlisted person could never get a seat. All are in `src/lib/domain/application-state.ts` and tested. | Easy |
| One scheduled address, `/api/cron/tick`, does every timed job and is safe to run at any time | Vercel's free plan runs a schedule once a day. Supabase can call the address every five minutes for free. | Easy |
| Every email is written to a table in the same transaction as the change it describes, then sent | An email can never describe something that did not happen, and nothing is sent twice. | Medium |
| Rate limits live in Postgres unless Upstash is configured | One less service. | Easy |
| Error reports go out from the server only | Keeps the browser download small. | Easy |
| The homepage goes hero, skyline, events, then the rest, with tighter spacing than the inner pages | The owner asked for it on 24 December 2026. Visitors reach the events in two screens instead of ten. | Easy |
| On a phone, the city signs and the three crown cards are strips you swipe | Shorter page, and the next card peeks in to show there is more. | Easy |
| The ball that rolls along the bottom starts on the truck and is served by its two roof paddles. It follows the scroll. | Nobody has to wait for it, and it takes no extra scrolling. With reduced motion it stays still. | Easy |
| The Aurixys name keeps its own letters but wears this site's gold and red | The owner found the original grey on black out of place here. | Easy |
| The public preview carries no notice that its people and numbers are samples | The owner asked for the bar to go on 24 December 2026. The sample people are still named "Demo". Clear anything visitors type in before the real launch. | Easy |
| The bot check is Vercel's own (BotID, free level). Turnstile takes over if its keys are set | The spec asked for Turnstile. This does the same job with no extra account, no puzzle and no third party in the page. | Easy |
| A sign-in button shows only while that provider is switched on in Supabase | Nobody presses a button that cannot work. | Easy |
| The night sky is a still SVG file, and the metro train is its own small layer over it | Faster first paint. With the train inside the picture, the browser redrew the whole skyline for every frame. | Easy |

Measured on 23 December 2026 on the production build, in Chrome imitating a phone four times slower than a laptop on 1.6 Mbps: main content in 1.0 to 1.6 seconds, no layout shift, taps answered in 152 ms or less. This is a simulation. Check a real mid-range phone before launch.
