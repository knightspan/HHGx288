# Admin guide

How to run a meetup, a hackathon and a hacker house. You do not need to know any code.

Open `/admin` on the site and sign in with your email. All times on every screen are Indian time.

## What you will see

The bar at the top of the admin area:

| Page | Use it for |
| --- | --- |
| Overview | What needs you today, and every event. Open one here, or make a new one. |
| People | Find anybody who has signed up, and see their history |
| Partners | Companies, contacts, what they promised, what we promised |
| Email | The words in every email, and what was sent |
| Exports | Spreadsheets |
| Log | Who did what, and when |

Inside an event there are tabs: **Overview, Details, Programme, People, Applications, Judging, House** (called **On the day** for a meetup or hackathon)**, News** and **Money**. You only see the ones that event uses.

## Make an event

**The quick way: copy the last one.** Open the old event, go to **Overview**, find **Run it again**, type a title and a date, and press **Duplicate**. The programme, questions, judging sheet, shifts and planned budget come along, with every time moved to the new date. People, money and results do not.

**From nothing:** Admin > **New event**. Choose meetup, hackathon or hacker house. You get a sensible programme and settings to change.

Then, in this order:

1. **Details**: title, dates, places, venue and the pitch. Never set more places than the venue safely holds.
2. **Programme**: the schedule, speakers, FAQs, meals, shifts and so on. Pick the list you want at the top.
3. **People > Crew and roles**: name a safety contact first.
4. **Overview > Status**: move it to **Announced**, then to **Open** when people can sign up.

### What each status means

| Status | What the public sees |
| --- | --- |
| Draft | Nothing |
| Announced | The page, but no sign-up yet |
| Open | People can sign up, inside the dates in Details |
| Entry closed | No new sign-ups. Everybody keeps their place. |
| Happening now | The live page comes first |
| Ended | Projects and results. Certificates and feedback emails go out. |
| Archived | The same as Ended, filed away |
| Cancelled | A cancelled notice. **There is no way back from this one.** |

## Give people access

Everybody on the crew gets one role, for one event. They see only what that role needs.

| Role | Can do | Cannot see |
| --- | --- | --- |
| Organiser | Run the event | Incident reports |
| Volunteer | Door, meals, shifts | Phone numbers, allergies, reports |
| Reviewer | Read applications | Who wrote them |
| Judge | Score the projects they were given | Other judges' scores |
| Mentor | Record progress reviews | Private details |
| Safety contact | Read and close incident reports | |

On **People > Crew and roles** there are two ways:

- **Give a role to somebody who signs in.** Type their email. The next time they sign in, their tools are at `/work`.
- **Make a helper link.** For somebody who does not want an account. Copy the link and send it to that one person. It opens one role at one event, and stops working after the event.

To take access away, press **Remove** in the list. It works at once.

Only an admin can make somebody an organiser.

## Run a meetup

**Before**

- People sign up and get a QR ticket at once. When it is full they join a waitlist. If somebody cancels, the next person gets an offer with a time limit. You do nothing.
- Somebody who missed two events waits for your yes under **People > Waiting for approval**.
- Pick the demos under **People > Demo slots**. They get an email with their slot at once. If you give a taken slot to somebody else, tell the first person yourself.
- Reminders go out three days and three hours before.
- Somebody under 18 shows **Guardian form received** next to their name. Press it once you have seen the signed form.

**On the day:** follow the [event-day checklist](EVENT-DAY.md).

**After:** see [Close any event](#close-any-event).

## Run a hackathon

Everything in a meetup, and also:

**A week before**

- **Programme > Rubric**: check the judging sheet. The weights add up to 100. It is public, so do not change it once judging starts.
- **Judging > Have enough judges**: type your numbers. It tells you how many judges you need. Invite two more than that.
- **Details**: check when submissions close.

**During the day**

- Teams make themselves on the event page: one person starts a team and shares the invite link.
- Work saves by itself. After the deadline nothing more is accepted, whatever the clock on a laptop says.
- Need more time? **Judging > Deadline > Extend**. Tell everybody with **News > Post an announcement**.

**Judging**

1. Every team gets a table number when it is made. Put the numbers on the tables.
2. When submissions close, press **Assign judges**. Judges see their list on their phones.
3. If a judge knows a team, they tap **I have a conflict** on their phone. The project goes to somebody else.
4. **Read the ranking, then decide** shows two orders: plain averages, and one corrected for strict and generous judges. Where they disagree, talk about it. The numbers help you. You decide.
5. Put the finalists in order. Press **Open demo mode** on the laptop at the big screen. Space starts the clock, the arrow keys change team, F fills the screen.
6. Add the awards, then press **Publish results**. Nobody sees anything until then, and you cannot undo it. Teams get their judges' notes, without names.

## Run a hacker house

Everything in a hackathon, and also:

**Before you open applications**

Overview shows a **Go or no-go** list. The event **cannot open** until somebody writes down who confirmed the safe number of people overnight, and where the paper is. An admin can override this with a written reason. Please do not.

**Applications**

1. Give at least two people the reviewer role.
2. On **Applications**, press **Assign reviewers**. Each application goes to two of them, without a name, email, city or photo. Press it again whenever new ones arrive.
3. If two readers are far apart, a third reads it too.
4. Under **To decide**, tick the applications, choose Accept, Waitlist or Decline, and press **Decide and email**. **The emails go out at once.** Read them at the bottom of the page first.
5. Names appear after the decision.

An accepted person has 72 hours to confirm, with a deposit if you set one. If they do not, their seat goes to the best-scored person on the waitlist.

Somebody asked not to pay the deposit? Say yes under **Deposit waivers**, quickly and without questions. It does not touch their score.

**The week before**

- Accepted people fill in a short form: arrival, food, bed and access needs. The **House** tab shows who has not.
- **House > Beds**: put each person in a room. Nobody is placed for you. Women-only rooms accept only people who asked for one.
- **House > Meals**: the number of plates for each meal, by food type. Press **Kitchen sheet** to send it to the kitchen. It has no names.
- **Programme > Mentor slots**: add twenty-minute slots. Teams book them.
- **House > Wi-Fi and help contacts**: only people who have checked in can see these.

**During the weekend**

- **House > Teams, most stuck first**: after each review, red teams are at the top. Go to them.
- **House > Doubles**: press **Draw random pairs**, then tap the pair that lost each game.
- A red notice on this tab means somebody used the help button. You cannot read the report. Make sure a safety contact has.

## Close any event

1. **People**: look through the guest list for anybody who came but is not marked as checked in. Fix it on the Door page first.
2. **Overview > Status**: move it to **Ended**. Everybody not checked in is marked as missed. Certificates and three feedback questions go out by themselves.
3. Did the door miss somebody? Find them on **People** and press **They did come**. Their deposit and certificate follow.
4. **Money > Refunds due**: an admin ticks the names and presses **Send refunds**. Check the names first: a refund cannot be called back.
5. **Money > Budget**: fill in what things really cost.
6. **Partners**: tick off each promise you kept.
7. **News > Feedback**: read it together.
8. **Overview > Run it again**.

In an emergency, open **People**, find the person and press **Emergency details**. The log records that you looked.

Allergies, access needs and emergency contacts are deleted 30 days after the event. If you need a kitchen total for your records, export it before then.

## Partners and money

- A company fills in the form on the partner page, and appears under **Partners**.
- For each event, set where the conversation is, the amount, and what we promised them.
- Their logo shows in public **only** when you tick **Show them on the site** and the deal is committed or paid. Tick it after they agree in writing.
- **Only one list may ever go to a partner:** Exports > **People who agreed to hear from a partner**. Those people said yes to that partner by name. Never send a guest list to anybody.

## Change the words in an email

Admin > **Email**. Choose an email, change the text, look at the preview and save. You can change it for one event or for all of them. Words inside double curly brackets, such as `{{name}}`, are filled in for you. Leave them as they are.

The list underneath shows what was sent, what is waiting and what failed.

## When somebody asks about their data

People can download or delete their own data from **My pass**, with no account needed. If they ask you instead, send them there. If they lost the email, they can get a new link on the sign-in page. Payment records stay, without their name, because tax law needs them.

## If you are stuck

| Problem | Try this |
| --- | --- |
| They did not get the email | Admin > Email shows if it was sent. Ask them to look in spam. They can ask for a new link on the sign-in page. |
| They paid but the seat is not confirmed | Wait two minutes and reload. If it stays, look at Money > Deposits, then at the Razorpay dashboard. **Do not ask them to pay again.** |
| Two phones checked in the same person | Nothing is wrong. It shows under People > Check-in conflicts. Look at it and press **Seen**. |
| The wrong person was accepted | Call them first: the email has gone out. Then press **Take back** under Applications > Accepted, or **Cancel seat** on the People tab if they have confirmed. |
| A page says it cannot be found | You may not have that role. Ask an admin. |
