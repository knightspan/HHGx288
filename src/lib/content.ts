/* The approved copy from design-reference/hacker-house-gurgaon.html. Dates come from the database; these words do not change. */
export const HOUSE_FAQS = [
  ["Who can apply?", "Anyone who can ship: developers, designers, hardware people, product people. Students and working builders both. Come solo or in a team of up to three."],
  ["What does it cost?", "Nothing. A ₹500 deposit holds your seat and comes back at check-in. Ask us to waive it if that is a barrier."],
  ["I live far away. Should I still apply?", "Yes. We are arranging beds near the venue for outstation builders. Say so in your application."],
  ["How do you choose fifty people?", "We look at what you have made and what you say you will ship. Every application is read by a builder."],
  ["Do I need to play pickleball?", "No. Saturday's doubles hour is for beginners too, and paddles are at the venue."],
  ["Who owns what I build?", "You do. No equity, no rights taken by the hosts or partners."],
] as const;

export const TRACKS = [
  ["AI agents and apps", "Agents that finish the job while you sleep. Interfaces nobody has seen yet."],
  ["Developer tools and infrastructure", "Compilers, runtimes, databases, evals. Make every other builder faster."],
  ["Hardware, robotics and sport tech", "Drones, sensors, court vision. The court next door is your test rig."],
] as const;

/** Day 1 to 3 of the house, as offsets, so the seed and the fallback homepage share one list. */
export const HOUSE_SCHEDULE = [
  { day: "Friday", offset: 0, items: [["18:00", "Check-in, dinner, first serve"], ["19:30", "Pledges: one minute to say what you will ship"], ["21:00", "Build begins"]] },
  { day: "Saturday", offset: 1, items: [["10:00", "Review one: cut the scope in half"], ["17:00", "Doubles hour. Losers fix a bug for the winners"], ["21:00", "Review two: put it in front of a real user"]] },
  { day: "Sunday", offset: 2, items: [["11:00", "Code freeze. No late line calls"], ["12:00", "Judging at your table"], ["15:00", "Demo night: eight teams, four minutes each"], ["17:00", "Awards"]] },
] as const;

/** Shown at the very bottom of every public page. A link that is empty is not shown. */
export const CREDITS = { site: "https://aurixys.com", team: [
  { name: "Vishal Shivaji Patil", note: "Built this website", linkedin: "https://www.linkedin.com/in/vishal-shivaji-patil-2b3652244/", x: "" },
  { name: "Bhagyashri Sadashiv Patil", note: "", linkedin: "https://www.linkedin.com/in/bhagyashri-patil-9021bb329/", x: "" },
  { name: "Kavish Naveen Joshi", note: "", linkedin: "https://www.linkedin.com/in/kavish-j-7a0699330/", x: "" },
] };
export const CITIES = [["Delhi", "दिल्ली"], ["Gurgaon", "गुड़गांव"], ["Jaipur", "जयपुर"], ["Ahmedabad", "अहमदाबाद"], ["Mumbai", "मुंबई"], ["Pune", "पुणे"], ["Bengaluru", "बेंगलुरु"], ["Chennai", "चेन्नई"]] as const;

export const PITCH = {
  meetup: {
    tagline: "Five demos, five minutes each. Then open tables and doubles.",
    pitch: `Most tech evenings are forty minutes of slides and ten minutes of the thing you came for. We cut the slides.

Fifty people who make things, one basement with courts, three hours. Five of you show something that runs. Everyone else asks the questions that make it better. Then the tables open, and anyone can host one.

## What you leave with
- Three people whose work you want to follow
- One blunt, useful opinion on what you are building
- A date in your calendar for the hackathon

## Who should come
Anyone building. A finished product, a half-soldered board, an idea you have rebuilt twice. You do not need a demo to come. You need to be making something.

## Want to demo?
Propose it when you RSVP. Live things only: no slides, no "coming soon". Organisers pick five, with a bias towards people who have never demoed before.`,
    sessions: [["16:00", "16:25", "Doors, chai, name tags", "Write what you are stuck on under your name. It is the best opening line in the room.", "Café"], ["16:25", "16:30", "Welcome in five minutes", "House rules, Wi-Fi, who to ask for help.", "Courts one and two"], ["16:30", "17:15", "Five demos, five minutes each", "Live things only. Two questions after each.", "Courts one and two"], ["17:15", "18:15", "Open tables", "Anyone can host one. Put yours on the live page and people will find you.", "Everywhere"], ["18:15", "18:50", "Doubles", "Beginners welcome. Paddles are at the venue.", "Court three"], ["18:50", "19:00", "One ask, one offer", "Stand up, say one thing you need and one thing you can give. Ten seconds each.", "Courts one and two"]],
    faqs: [["Do I need an account?", "No. RSVP with your email and we send you a private link. That link is your pass, your ticket and your way to cancel."], ["What if it is full?", "Join the waitlist. When a place opens we offer it in order, and you get a fixed time to say yes."], ["What if I cannot come?", "Free your place from your pass. It takes one tap and lets somebody else in. After repeated no-shows we check with you before giving you another place."], ["Can I bring a friend?", "They need their own RSVP, because the venue has a safe limit."], ["I am under 18. Can I come?", "To daytime events, yes, once we have a signed consent form from your parent or guardian. We will explain how after you RSVP."]],
    shifts: [["Set up the room", "14:30", "16:00", 3, "Tables, power at every table, Wi-Fi check, signs from the street to the basement."], ["Door", "15:45", "17:00", 2, "Scan passes. Load the guest list on your phone before you go downstairs."], ["Floor and time-keeping", "16:15", "19:00", 2, "Keep demos to five minutes. Look for anyone standing alone and introduce them."], ["Reset the venue", "19:00", "19:45", 3, "Leave it cleaner than we found it."]],
  },
  hackathon: {
    tagline: "One brief, twelve hours, judged demos by 9 pm.",
    pitch: `Twelve hours is enough to build something real, if you are honest about what to leave out.

You get the brief at 9:45 in the morning. By half past six it is live or it is not. Every team is judged at its own table by at least three people who write software or build hardware for a living, and every team gets feedback, not only the winners.

## How judging works
- Judges come to you. No queue, no stage fright, no slides
- Four things count: it works live, it is useful to someone, it is technically deep, and it is made with care
- We correct for harsh and generous judges, and people, not a formula, confirm the finalists

## Rules that keep it fair
- Say what existed before today. Building on old work is fine. Hiding it is not
- Use any AI tool you like, and say what it did
- Submissions close by our server's clock, not yours

## Come alone
Many good teams meet at breakfast. Use the find-a-team board before the day: say what you bring and what you need.`,
    sessions: [["09:00", "09:45", "Doors, breakfast, find your table", "Solo? There is a table for people looking for a team.", "Café"], ["09:45", "10:00", "The brief", "One problem, three tracks, and how judging works.", "Courts one and two"], ["10:00", "12:30", "Build", "Mentors walk the floor. Book one if you want twenty minutes.", "Courts one and two"], ["12:30", "13:15", "Lunch, and cut the scope in half", "Eat with a team that is not yours. Tell them what you are dropping.", "Café"], ["13:15", "18:30", "Build", "Chai at four. Put it in front of a stranger by five.", "Courts one and two"], ["18:30", "18:45", "Code freeze", "Submissions close at 6:30 pm by the server's clock.", ""], ["18:45", "19:50", "Judging at your table", "At least three judges visit every team. Stay at your table.", "Courts one and two"], ["19:50", "20:20", "Dinner while judges confer", "", "Café"], ["20:20", "21:00", "Finalist demos and awards", "Four minutes each, live.", "Courts one and two"]],
    faqs: [["Do I need a team?", "No. Come solo, bring up to two others, or meet people on the find-a-team board."], ["Can I use code I already have?", "Yes, if you say so in your submission. Judges score what you did today."], ["Can I use AI tools?", "Yes. Tell the judges which ones and what they did. They will ask you to explain any part of it."], ["What does it cost?", "Nothing. Food is included."], ["Who owns what I build?", "You do. No equity, no rights taken by the hosts or partners."]],
    shifts: [["Set up the room", "07:30", "09:00", 4, "Table numbers, power, extension boards, Wi-Fi test with every spare phone."], ["Door", "08:45", "10:15", 2, "Scan passes. Seat solo builders together."], ["Meals", "12:15", "13:30", 3, "Scan each pass once per meal. Keep Jain and vegan food apart and labelled."], ["Judging runners", "18:15", "20:00", 3, "Walk judges to tables. Tell teams how far along judging is."], ["Reset the venue", "21:00", "22:00", 4, "Leave it cleaner than we found it."]],
  },
  house: {
    tagline: "Fifty builders, forty-eight hours, one demo night.",
    pitch: `The best builder in your city has probably never met the best builder in the next one. We are putting fifty of them in one room for a weekend.

Come with the idea you keep postponing. Leave with a version that strangers have already used.

## What makes it different
- We read builds, not bios. Two builders score every application without seeing a name, a city or a college
- On Friday every team pledges one sentence. On Sunday the room finds out who kept it
- Three reviews with a mentor, so nobody discovers on Sunday that they built the wrong thing
- Sleep is on the schedule. A tired demo is a bad demo

## What we take care of
Food, courts, power, internet and mentors. Beds near the venue if you are coming from outside Gurgaon. You bring a laptop, a charger and something you cannot stop thinking about.

## What it costs
Nothing. A ₹500 deposit holds your seat after you are accepted and is refunded once you check in. If that is a barrier, tick the box and we waive it.`,
    shifts: [["Door", "17:15", "20:00", 3, "Scan passes. Show people where to leave bags."], ["Friday night floor", "21:00", "25:00", 2, "Two people awake at all times. Know the safety contact and the nearest hospital."], ["Night watch", "25:00", "31:00", 2, "Quiet hours. Walk the floor every hour. Send tired people to bed."]],
  },
} as const;
