# Put it online

Plan for about two hours, plus up to a day of waiting for email DNS. Do the steps in order. Keep everything in **test mode** until the last section.

This guide follows each provider's public documentation as of December 2026. Nobody has yet run it against real accounts, so expect small differences in button names. Please correct this file as you go.

## Before you start

**Accounts:** GitHub, Vercel, Supabase, Resend, Razorpay, Cloudflare (optional, stops bots), Sentry (optional, reports errors), and a domain name.

**Costs to agree first:**

- **Vercel.** The free Hobby plan is for personal, non-commercial use. An event with deposits and partners probably does not qualify, so plan for one Pro seat.
- **Supabase.** The free plan has no automatic backups and pauses a project after about a week with little activity. Use Pro while an event is running.
- **Resend.** The free plan sends 100 emails a day and 3,000 a month.

Write secrets straight into Vercel's settings. Never put them in chat, a document or Git.

## 1. Database (Supabase)

1. Create a project. Choose the **Mumbai (ap-south-1)** region and a long database password.
2. Press **Connect** and copy two addresses:
   - **Transaction pooler**, port 6543: for the running site
   - **Session pooler**, port 5432: for migrations and backups
3. From your own machine, apply the schema and add the three draft events:

   ```bash
   DATABASE_URL="<session pooler address>" pnpm db:migrate
   DATABASE_URL="<session pooler address>" APP_ENV=production pnpm db:seed
   DATABASE_URL="<session pooler address>" APP_ENV=production pnpm make-admin you@yourdomain
   ```

   In Windows PowerShell, set the value first with `$env:DATABASE_URL = "..."`, run the command, then close the window.
4. Turn off the **Data API** (Project Settings > API). The site never uses it, and the migration also removes its access to our tables.
5. Storage: create a **private** bucket called `project-media`.

## 2. Site (Vercel)

1. Push this repository to GitHub, then import it in Vercel.
2. Add the environment variables below for **Production**. Each one is explained in `.env.example`.

   | Variable | Value |
   | --- | --- |
   | `APP_ENV` | `production` |
   | `SITE_URL` | `https://your-domain`, with no slash at the end |
   | `APP_SECRET`, `CRON_SECRET` | Two different results of `openssl rand -base64 32` |
   | `DATABASE_URL` | The **transaction pooler** address |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys |

   Also set `ENABLE_EXPERIMENTAL_COREPACK` to `1`. It makes Vercel use the exact pnpm version named in `package.json`. In the first build log, check that the pnpm line says 12.

3. For **Preview**, use `APP_ENV=preview` and a **second** Supabase project. Never point a preview at the live database.
4. Deploy, then open `/api/health`. It should answer with `ok`.

## 3. Domain

In Vercel, open Settings > Domains and add your domain. Add the DNS records it shows at your domain company. HTTPS turns on by itself. Update `SITE_URL` and redeploy.

## 4. Email (Resend)

1. Add your domain in Resend. A subdomain such as `mail.your-domain` protects your main address.
2. Add the DNS records Resend shows: **SPF** and **DKIM**. Add **DMARC** too: a TXT record at `_dmarc` with `v=DMARC1; p=none; rua=mailto:you@your-domain`.
3. Wait for "Verified".
4. Set `RESEND_API_KEY` and `EMAIL_FROM`. Set `EMAIL_REPLY_TO` to a mailbox that somebody reads every day: the site tells people they can reply to any email. Leave `EMAIL_MODE=capture`.
5. Add a webhook to `https://your-domain/api/webhooks/resend` for delivered, bounced, complained and failed. Put its signing secret in `RESEND_WEBHOOK_SECRET`.
6. When you are ready to send real email, set `EMAIL_MODE=live`, redeploy, and press **Send a test to me** in Admin > Email.

## 5. The scheduled job

One address does all timed work: waitlist offers, seat deadlines, reminders, certificates, private-data deletion and payment checks. `vercel.json` calls it once a day, which is all the free plan allows and is **not often enough** for three-hour reminders. Have Supabase call it every five minutes. In the SQL editor:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('https://your-domain/api/cron/tick', 'tick_url');
select vault.create_secret('<your CRON_SECRET>', 'tick_secret');

select cron.schedule('tick', '*/5 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'tick_url'),
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tick_secret')),
    body := '{}'::jsonb)
$$);
```

Check it after ten minutes: `select * from job_runs;` should show recent times. The calls also stop the free plan from pausing the project.

## 6. Payments (Razorpay, test mode)

1. In the dashboard, switch to **Test Mode**.
2. Make API keys. Set `RAZORPAY_KEY_ID` (starts with `rzp_test_`) and `RAZORPAY_KEY_SECRET`.
3. Set payment capture to **automatic**. A seat is confirmed only when a payment is captured.
4. Add a webhook to `https://your-domain/api/webhooks/razorpay`. Choose a long secret and set the same text as `RAZORPAY_WEBHOOK_SECRET`. Tick these events: `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`.
5. Redeploy and rehearse the whole path: apply, accept, pay with a [test card](https://razorpay.com/docs/payments/payments/test-card-details/), check in, refund. Admin > Money should show each step.

## 7. Google and GitHub sign-in (optional)

People can always sign in by email link. To add buttons, open Supabase > Authentication > Providers and turn on Google, GitHub or both. Each page shows the callback address to give Google or GitHub. Then add `https://your-domain/auth/callback` under Authentication > URL Configuration > Redirect URLs.

## 8. Bot check, rate limits, error reports (optional)

- **Cloudflare Turnstile:** add a widget for your domain and set both keys. The RSVP, application, partner and sign-in forms then check for bots.
- **Upstash Redis:** set both values. Without them, limits are kept in Postgres.
- **Sentry:** set `SENTRY_DSN`.

## 9. Before you tell anyone

- [ ] A lawyer has read `/privacy`, `/terms` and `/refunds`. The legal entity and grievance officer are named, and the draft label is gone.
- [ ] A test RSVP reaches Gmail and Outlook, not the spam folder. A reply to it reaches you.
- [ ] `/dev` shows "not found" on the live site.
- [ ] A volunteer's phone checks somebody in with aeroplane mode on, inside the basement.
- [ ] You have restored one backup, as described below.

## 10. Real money

Do this only after the owner decides to. Repeat step 6 in **Live Mode** with live keys and a new live webhook, then set `ALLOW_LIVE_PAYMENTS=yes`. Without that word, the site refuses live keys. Pay one real deposit yourself and refund it before anybody else pays.

## Back up and restore

**Back up** every night while an event is open, and always just before a migration:

```bash
pg_dump "<session pooler address>" --schema=public --schema=app --schema=drizzle --no-owner --format=custom --file=hhg-$(date +%F).dump
```

The file holds personal details. Encrypt it, keep it off shared drives, and delete it within 30 days. Supabase Pro also keeps seven daily backups. Download the `project-media` bucket separately.

**Restore** into a **new, empty** Supabase project, never over the live one:

```bash
DATABASE_URL="<new session pooler address>" pnpm db:migrate
pg_restore --dbname="<new session pooler address>" --data-only --disable-triggers --schema=public --no-owner hhg-2027-03-10.dump
```

`--disable-triggers` needs an owner-level role. If Supabase refuses it, use the dashboard's own restore. Then point `DATABASE_URL` at the new project, redeploy, and check `/api/health` and one person's pass.

**Undo a bad release:** Vercel > Deployments > the last good one > Promote. If that release changed the database, write a new migration that reverses it. Do not edit an old one.
