# Put it online

Plan for about two hours, plus up to a day of waiting for email DNS. Do the steps in order. Keep everything in **test mode** until the last section.

This guide follows each provider's public documentation as of December 2026. The preview at `hhgx288.vercel.app` was put online on 24 December 2026, so the Vercel and Supabase parts have been run for real, from the terminal. Email, payments, the bot check, Google and GitHub sign-in and the domain have not, so expect small differences there. Please correct this file as you go.

## Before you start

**Accounts:** GitHub, Vercel, Supabase, Resend, Razorpay, Sentry (optional, reports errors), and a domain name.

**Costs to agree first:**

- **Vercel.** The free Hobby plan is for personal, non-commercial use. An event with deposits and partners probably does not qualify, so plan for one Pro seat.
- **Supabase.** The free plan has no automatic backups and pauses a project after about a week with little activity. Use Pro while an event is running.
- **Resend.** The free plan sends 100 emails a day and 3,000 a month.

Write secrets straight into Vercel's settings. Never put them in chat, a document or Git.

## The preview that is online now

| | |
| --- | --- |
| Address | `https://hhgx288.vercel.app`, open to anyone. The people and numbers in it are samples |
| Vercel | Project `hhgx288`, free plan. **Every push to `main` publishes it** |
| Database | Supabase `hhg-preview`, free plan, Mumbai, added with `vercel integration add supabase --meta region=bom1 --billing-plan free --environment development --no-env-pull` |
| Settings | `APP_ENV=preview`, `EMAIL_MODE=capture`, its own secrets, and `DATABASE_URL` pointing at the transaction pooler with everything after `?` removed |
| Admin | `pnpm preview:admin` prints a link that signs in the sample admin once, within 20 minutes. It needs `.env.hosted-preview`, which is only on the machine that set this up |

## Switching to the real site

A clean database is ready: Supabase `hhg-live`, free plan, Mumbai, with the three real events as drafts and nobody in it. Its settings are in `.env.hosted-live`, only on the machine that set this up. The public address still shows the preview, because the real site needs one working way to sign in first.

**Google sign-in**

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), make a project. Under Branding, give the app name and your email. Under Audience, choose External and publish it.
2. Under Clients, make a **Web application** client. Add this redirect address: `https://krnpdpzaaczmjzfjilkf.supabase.co/auth/v1/callback`
3. In Supabase, open `hhg-live` > Authentication > Providers > Google. Turn it on and paste the client ID and secret.
4. Under Authentication > URL Configuration, set the site URL to the public address and add the redirect address `https://<public address>/**`.

The Google button appears on the sign-in page by itself within a minute. GitHub works the same way.

**Email** needs a domain you own: see section 4.

**The switch**

1. In Vercel, for Production, set `APP_ENV=production` and copy these from `.env.hosted-live`: `DATABASE_URL` (use the value of `SITE_DATABASE_URL`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `APP_SECRET`, `CRON_SECRET`. Redeploy.
2. Run `pnpm live:admin you@yourdomain` and open the link it prints.
3. Move each event to Announced, and to Open when 288 has agreed to it.
4. Set up the five-minute job in section 5, or waitlist offers and three-hour reminders will be late.

Never open the site to real people on the sample database.

## 1. Database (Supabase)

1. Create a project. Choose the **Mumbai (ap-south-1)** region and a long database password.
2. Press **Connect** and copy two addresses:
   - **Transaction pooler**, port 6543: for the running site
   - **Session pooler**, port 5432: for migrations and backups
3. From your own machine, apply the schema and add the three draft events. In Windows PowerShell:

   ```powershell
   $env:DATABASE_URL = "<session pooler address>"
   $env:APP_ENV = "production"
   pnpm db:migrate
   pnpm db:seed
   ```

   On a Mac or Linux, use `export DATABASE_URL="..."` and `export APP_ENV=production` instead. Close the window when you finish, so that later commands do not reach the live database.
4. Turn off the **Data API** (Project Settings > API). The site never uses it, and the migration also removes its access to our tables.
5. Storage: create a **private** bucket called `project-media`.

## 2. Site (Vercel)

1. Nothing to do for the bot check on Vercel: the site uses Vercel's own, which is free and needs no keys. It refuses robot-driven browsers, so test forms by hand. To use Cloudflare Turnstile instead, or to host elsewhere, add a Turnstile widget and set its two keys.
2. In Vercel, import the GitHub repository. Keep the settings it suggests.
3. Add the environment variables below for **Production**. Each one is explained in `.env.example`. You can paste a whole `.env` file into the first box.

   | Variable | Value |
   | --- | --- |
   | `APP_ENV` | `production` |
   | `SITE_URL` | `https://your-domain`. Until you have a domain, leave it out: the site uses its `vercel.app` address |
   | `APP_SECRET`, `CRON_SECRET` | Two different results of `openssl rand -base64 32` |
   | `DATABASE_URL` | The **transaction pooler** address |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Leave out on Vercel |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys |

   Also set `ENABLE_EXPERIMENTAL_COREPACK` to `1`. It makes Vercel use the exact pnpm version named in `package.json`. In the first build log, check that the pnpm line says 12.

4. Deploy, then open `/api/health`. It should answer with `ok`. If it does not, open the project's **Logs** in Vercel: the site lists every setting it is missing when it starts.
5. Make yourself the admin. In the PowerShell window from section 1:

   ```powershell
   $env:SITE_URL = "https://<the address Vercel gave you>"
   pnpm make-admin you@yourdomain
   ```

   It prints a link that signs you in once, within 20 minutes. This works before email is set up. Keep the link to yourself.
6. For **Preview**, use `APP_ENV=preview`, its own `APP_SECRET` and a **second** Supabase project. Never point a preview at the live database. If you do not need previews, leave their variables empty and they will not load.

**If you forget a setting:** a hosted copy counts as the live site unless `APP_ENV` says `preview`. It never runs in development mode, so `/dev` stays closed. It also never uses the built-in signing secret.

**To show the design before the accounts are ready:** set `APP_ENV=preview`. Search engines are kept out and forms work without the bot check. Deposits cannot be paid until you add Razorpay test keys. Use a database with no real people in it. To fill that database with sample data, run `pnpm db:seed:demo` with `APP_ENV` set to `preview`.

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

## 8. Rate limits and error reports (optional)

- **Upstash Redis:** set both values. Without them, limits are kept in Postgres.
- **Sentry:** set `SENTRY_DSN`.

## 9. Before you tell anyone

- [ ] A lawyer has read `/privacy`, `/terms` and `/refunds`. The legal entity and grievance officer are named, and the draft label is gone.
- [ ] A test RSVP reaches Gmail and Outlook, not the spam folder. A reply to it reaches you.
- [ ] `/dev` shows "not found" on the live site, and the RSVP form accepts you.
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
