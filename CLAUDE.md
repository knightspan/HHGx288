# Hacker House Gurgaon: working rules

`PROMPT.md` is the full specification. `design-reference/hacker-house-gurgaon.html` is the approved design.

## How to work

- Work on one phase at a time. Stop at the end of each phase and wait for approval.
- Read existing code before changing it. Reuse components before making new ones.
- Before you say something works, run it. Say plainly what you did not test.
- Run type check, lint and tests before every commit. Never skip or weaken a failing test to make it pass.
- Keep commits small. Never commit secrets or `.env` files.
- When a decision is easy to change later, pick the simple option and note it in `docs/DECISIONS.md`. Ask only when a choice costs money, affects privacy or is hard to undo.
- Check current official docs for Next.js, Supabase, Razorpay and Resend. Do not rely on memory for their APIs.

## Always

- Check permissions on the server, and keep row-level security on for every table.
- Change application states only through the state module.
- Confirm payments only from verified webhooks.
- Store times in UTC and show them in Asia/Kolkata. Store money in paise.
- Support keyboard use, reduced motion and a 390 px wide screen.

## Never without asking me

- Use live payment keys, send email to real people or issue refunds
- Run destructive commands on a hosted database
- Add a paid service
- Redesign the approved look, or change the Two88 logo
- Invent partners, mentors, prizes, numbers or testimonials
