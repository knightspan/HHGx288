-- Row-level security for every table.
--
-- How it works: the server connects as the owner, then drops to the role `app_user`
-- inside a transaction and sets app.profile_id, app.mode and app.crew_event (see src/db/client.ts).
-- Every policy reads those three settings. If they are missing, nothing is visible.
-- Supabase's own `anon` and `authenticated` roles get no access at all, so the public
-- Data API cannot read these tables even with a valid key.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then create role app_user nologin; end if;
end $$;
--> statement-breakpoint
do $$ begin execute format('grant app_user to %I', current_user); end $$;
--> statement-breakpoint
create schema if not exists app;
--> statement-breakpoint
grant usage on schema public, app to app_user;
--> statement-breakpoint
grant select, insert, update, delete on all tables in schema public to app_user;
--> statement-breakpoint
revoke all on access_tokens, webhook_events, rate_limits, job_runs from app_user;
--> statement-breakpoint
-- Rows are not enough: people may edit their own row but not every column in it.
-- Admin rights, no-show counts, finalist flags, deadlines and demo slots change only through server code that checks and logs.
revoke insert, update, delete on profiles, projects, judge_assignments, application_reviews, applications, registrations, tickets,
  payments, refunds, event_roles, audit_log, doubles_entries, open_tables, demo_proposals, certificates from app_user;
--> statement-breakpoint
grant update (name, phone, city, handle, bio, link, is_public, marketing_opt_in, updated_at) on profiles to app_user;
--> statement-breakpoint
grant update (note, submitted_at) on judge_assignments to app_user;
--> statement-breakpoint
grant insert, delete on doubles_entries to app_user;
--> statement-breakpoint
grant insert, delete on open_tables to app_user;
--> statement-breakpoint
-- Emails carry private links. Organisers can see that an email was sent, never the link inside it.
revoke all on email_log from app_user;
--> statement-breakpoint
grant select (id, event_id, profile_id, to_email, template, subject, category, status, send_at, attempts, error, sent_at, created_at) on email_log to app_user;
--> statement-breakpoint
do $$ declare r text; begin
  foreach r in array array['anon','authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
    end if;
  end loop;
end $$;
--> statement-breakpoint
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
--> statement-breakpoint

create or replace function app.pid() returns uuid language sql stable as
$$ select nullif(current_setting('app.profile_id', true), '')::uuid $$;
--> statement-breakpoint
create or replace function app.mode() returns text language sql stable as
$$ select coalesce(nullif(current_setting('app.mode', true), ''), 'visitor') $$;
--> statement-breakpoint
create or replace function app.crew_event() returns uuid language sql stable as
$$ select nullif(current_setting('app.crew_event', true), '')::uuid $$;
--> statement-breakpoint
-- Guests never hold powers, and a crew link never carries admin rights.
create or replace function app.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select app.mode() = 'member' and exists (select 1 from profiles where id = app.pid() and is_admin and deleted_at is null) $$;
--> statement-breakpoint
create or replace function app.has_role(ev uuid, variadic wanted text[]) returns boolean language sql stable security definer set search_path = public as
$$ select exists (
     select 1 from event_roles r
     where r.event_id = ev and r.profile_id = app.pid() and r.role = any(wanted)
       and (app.mode() = 'member' or (app.mode() = 'crew' and app.crew_event() = ev and r.role <> 'organiser'))
   ) $$;
--> statement-breakpoint
create or replace function app.staff(ev uuid) returns boolean language sql stable security definer set search_path = public as
$$ select app.is_admin() or app.has_role(ev, 'organiser') $$;
--> statement-breakpoint
create or replace function app.any_staff() returns boolean language sql stable security definer set search_path = public as
$$ select app.is_admin() or (app.mode() = 'member' and exists (select 1 from event_roles where profile_id = app.pid() and role = 'organiser')) $$;
--> statement-breakpoint
create or replace function app.event_public(ev uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from events where id = ev and status <> 'draft') $$;
--> statement-breakpoint
create or replace function app.checked_in(ev uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from check_ins c join tickets t on t.id = c.ticket_id where c.event_id = ev and t.profile_id = app.pid()) $$;
--> statement-breakpoint
create or replace function app.sees_audience(ev uuid, audience text) returns boolean language sql stable security definer set search_path = public as
$$ select case audience
     when 'everyone' then app.event_public(ev)
     when 'checked_in' then app.checked_in(ev)
     when 'confirmed' then exists (select 1 from registrations where event_id = ev and profile_id = app.pid() and status in ('confirmed','checked_in'))
     when 'waitlisted' then exists (select 1 from registrations where event_id = ev and profile_id = app.pid() and status in ('waitlisted','offered'))
     when 'crew' then app.has_role(ev, 'organiser','volunteer','reviewer','judge','mentor','safety')
     else false end $$;
--> statement-breakpoint
create or replace function app.in_team(team uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from team_members where team_id = team and profile_id = app.pid()) $$;
--> statement-breakpoint
create or replace function app.project_public(p uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from projects x join events e on e.id = x.event_id
     where x.id = p and x.submitted_at is not null and e.status in ('ended','archived')) $$;
--> statement-breakpoint
create or replace function app.judges(p uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from judge_assignments a where a.project_id = p and a.judge_id = app.pid() and app.has_role(a.event_id, 'judge'))
      and not exists (select 1 from judge_conflicts c where c.project_id = p and c.judge_id = app.pid()) $$;
--> statement-breakpoint
create or replace function app.staff_of_person(person uuid) returns boolean language sql stable security definer set search_path = public as
$$ select app.is_admin()
     or exists (select 1 from registrations r where r.profile_id = person and app.has_role(r.event_id, 'organiser'))
     or exists (select 1 from applications a where a.profile_id = person and a.status <> 'draft' and app.has_role(a.event_id, 'organiser'))
     or exists (select 1 from event_roles o where o.profile_id = person and app.has_role(o.event_id, 'organiser')) $$;
--> statement-breakpoint
create or replace function app.staff_of_application(a uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from applications where id = a and app.staff(event_id)) $$;
--> statement-breakpoint
create or replace function app.staff_of_team(t uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from teams where id = t and app.staff(event_id)) $$;
--> statement-breakpoint
create or replace function app.staff_of_project(p uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from projects where id = p and app.staff(event_id)) $$;
--> statement-breakpoint
create or replace function app.safety_of(i uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from incidents where id = i and app.has_role(event_id, 'safety')) $$;
--> statement-breakpoint

-- What a volunteer may see: name, ticket type, check-in status. Nothing else exists for them.
create or replace function app.door_list(ev uuid)
returns table (ticket_id uuid, code_hash text, name text, kind text, checked_in_at timestamptz)
language sql stable security definer set search_path = public as
$$ select t.id, t.code_hash, p.name, t.kind, c.scanned_at
   from tickets t join profiles p on p.id = t.profile_id
   left join check_ins c on c.ticket_id = t.id
   where t.event_id = ev and t.voided_at is null and (app.staff(ev) or app.has_role(ev, 'volunteer'))
   order by p.name $$;
--> statement-breakpoint
-- What a reviewer may see: the work, never the person.
create or replace function app.blind_queue(ev uuid)
returns table (review_id uuid, application_id uuid, build_link text, hard_part text, will_ship text, solo boolean,
               works int, hard int, realistic int, note text, tags text, submitted_at timestamptz, is_tie_break boolean)
language sql stable security definer set search_path = public as
$$ select r.id, a.id, a.build_link, a.hard_part, a.will_ship, a.teammates = '',
          r.works, r.hard, r.realistic, r.note, r.tags, r.submitted_at, r.is_tie_break
   from application_reviews r join applications a on a.id = r.application_id
   where a.event_id = ev and r.reviewer_id = app.pid() and app.has_role(ev, 'reviewer') and a.status = 'in_review'
   order by r.submitted_at nulls first, r.created_at $$;
--> statement-breakpoint
-- The public directory: only people who chose to be listed, only fields they chose to publish.
create or replace function app.builders()
returns table (id uuid, handle text, name text, city text, bio text, link text, skills text[])
language sql stable security definer set search_path = public as
$$ select p.id, p.handle, p.name, p.city, p.bio, p.link,
          coalesce((select array_agg(s.skill order by s.skill) from profile_skills s where s.profile_id = p.id), '{}')
   from profiles p where p.is_public and p.handle is not null and p.deleted_at is null order by p.name $$;
--> statement-breakpoint

-- Policies: organisers on everything that belongs to their event, except incidents.
do $$ declare t text; begin
  foreach t in array array['event_private','event_roles','tracks','sessions','challenges','event_people','announcements',
    'registrations','tickets','check_ins','check_in_conflicts','waitlist_offers','demo_proposals','applications','teams','team_members',
    'team_posts','projects','pledges','rubric_criteria','judge_assignments','awards','logistics','rooms','bed_assignments','meals',
    'meal_checks','progress_reviews','mentor_slots','mentor_bookings','doubles_entries','go_no_go_items','open_tables','crew_shifts',
    'budget_lines','sponsorships','feedback','certificates','payments'] loop
    execute format('create policy staff_all on %I for all to app_user using (app.staff(event_id)) with check (app.staff(event_id))', t);
  end loop;
  -- Your own rows
  foreach t in array array['consents','registrations','tickets','demo_proposals','applications','team_members','team_posts',
    'logistics','bed_assignments','doubles_entries','feedback','certificates','payments','event_roles'] loop
    execute format('create policy own_read on %I for select to app_user using (profile_id = app.pid())', t);
  end loop;
  foreach t in array array['team_posts','logistics','feedback','profile_skills'] loop
    execute format('create policy own_write on %I for all to app_user using (profile_id = app.pid()) with check (profile_id = app.pid())', t);
  end loop;
  -- Public programme of a published event
  foreach t in array array['tracks','sessions','challenges','event_people','rubric_criteria'] loop
    execute format('create policy public_read on %I for select to app_user using (app.event_public(event_id))', t);
  end loop;
end $$;
--> statement-breakpoint
create policy own_delete on doubles_entries for delete to app_user using (profile_id = app.pid());
--> statement-breakpoint
create policy own_insert on doubles_entries for insert to app_user with check (profile_id = app.pid() and pair is null and eliminated_round is null);
--> statement-breakpoint
create policy own_delete on open_tables for delete to app_user using (profile_id = app.pid());
--> statement-breakpoint
create policy own_insert on open_tables for insert to app_user with check (profile_id = app.pid() and not hidden);
--> statement-breakpoint
create policy own on profiles for select to app_user using (id = app.pid() and deleted_at is null);
--> statement-breakpoint
create policy own_update on profiles for update to app_user using (id = app.pid()) with check (id = app.pid());
--> statement-breakpoint
create policy staff_read on profiles for select to app_user using (app.staff_of_person(id));
--> statement-breakpoint
create policy staff_read on profile_skills for select to app_user using (app.staff_of_person(profile_id));
--> statement-breakpoint
create policy own_insert on consents for insert to app_user with check (profile_id = app.pid());
--> statement-breakpoint
create policy admin_read on consents for select to app_user using (app.is_admin());
--> statement-breakpoint
create policy public_read on events for select to app_user using (status <> 'draft' or app.staff(id));
--> statement-breakpoint
create policy staff_update on events for update to app_user using (app.staff(id)) with check (app.staff(id));
--> statement-breakpoint
create policy admin_insert on events for insert to app_user with check (app.any_staff());
--> statement-breakpoint
create policy guests_inside on event_private for select to app_user using (app.checked_in(event_id));
--> statement-breakpoint
create policy public_read on faqs for select to app_user using (event_id is null or app.event_public(event_id));
--> statement-breakpoint
create policy staff_all on faqs for all to app_user using (case when event_id is null then app.is_admin() else app.staff(event_id) end)
  with check (case when event_id is null then app.is_admin() else app.staff(event_id) end);
--> statement-breakpoint
create policy audience_read on announcements for select to app_user using (app.sees_audience(event_id, audience));
--> statement-breakpoint
create policy own_offer on waitlist_offers for select to app_user using (exists (select 1 from registrations r where r.id = registration_id and r.profile_id = app.pid()));
--> statement-breakpoint
create policy own_reviews on application_reviews for select to app_user using (reviewer_id = app.pid());
--> statement-breakpoint
create policy staff_all on application_reviews for all to app_user using (app.staff_of_application(application_id)) with check (app.staff_of_application(application_id));
--> statement-breakpoint
create policy staff_read on application_decisions for select to app_user using (app.staff_of_application(application_id));
--> statement-breakpoint
create policy team_read on teams for select to app_user using (app.in_team(id) or app.has_role(event_id, 'mentor'));
--> statement-breakpoint
create policy mates_read on team_members for select to app_user using (app.in_team(team_id));
--> statement-breakpoint
create policy team_read on team_invites for select to app_user using (app.in_team(team_id) or app.staff_of_team(team_id));
--> statement-breakpoint
create policy board_read on team_posts for select to app_user using (app.pid() is not null and app.event_public(event_id));
--> statement-breakpoint
create policy project_read on projects for select to app_user using (app.in_team(team_id) or app.project_public(id) or app.judges(id) or app.has_role(event_id, 'mentor'));
--> statement-breakpoint
create policy media_read on project_media for select to app_user using (exists (select 1 from projects p where p.id = project_id));
--> statement-breakpoint
create policy media_write on project_media for all to app_user using (exists (select 1 from projects p where p.id = project_id and app.in_team(p.team_id)))
  with check (exists (select 1 from projects p where p.id = project_id and app.in_team(p.team_id)));
--> statement-breakpoint
create policy public_read on pledges for select to app_user using (app.event_public(event_id));
--> statement-breakpoint
create policy team_write on pledges for all to app_user using (app.in_team(team_id)) with check (app.in_team(team_id));
--> statement-breakpoint
create policy own_assignments on judge_assignments for select to app_user using (judge_id = app.pid());
--> statement-breakpoint
create policy own_assignments_update on judge_assignments for update to app_user using (judge_id = app.pid()) with check (judge_id = app.pid());
--> statement-breakpoint
create policy own_conflicts on judge_conflicts for all to app_user using (judge_id = app.pid()) with check (judge_id = app.pid());
--> statement-breakpoint
create policy staff_all on judge_conflicts for all to app_user using (app.staff_of_project(project_id)) with check (app.staff_of_project(project_id));
--> statement-breakpoint
create policy own_scores on scores for all to app_user using (judge_id = app.pid()) with check (judge_id = app.pid() and app.judges(project_id));
--> statement-breakpoint
create policy staff_read on scores for select to app_user using (app.staff_of_project(project_id));
--> statement-breakpoint
create policy public_read on awards for select to app_user using (exists (select 1 from events e where e.id = event_id and e.results_published_at is not null));
--> statement-breakpoint
create policy own_room on rooms for select to app_user using (exists (select 1 from bed_assignments b where b.room_id = rooms.id and b.profile_id = app.pid()));
--> statement-breakpoint
create policy crew_read on meals for select to app_user using (app.has_role(event_id, 'volunteer') or app.checked_in(event_id));
--> statement-breakpoint
create policy crew_read on meal_checks for select to app_user using (app.has_role(event_id, 'volunteer'));
--> statement-breakpoint
create policy mentor_all on progress_reviews for all to app_user using (app.has_role(event_id, 'mentor')) with check (app.has_role(event_id, 'mentor'));
--> statement-breakpoint
create policy team_read on progress_reviews for select to app_user using (app.in_team(team_id));
--> statement-breakpoint
create policy inside_read on mentor_slots for select to app_user using (app.has_role(event_id, 'mentor') or exists (select 1 from team_members m where m.event_id = mentor_slots.event_id and m.profile_id = app.pid()));
--> statement-breakpoint
create policy inside_read on mentor_bookings for select to app_user using (app.in_team(team_id) or app.has_role(event_id, 'mentor'));
--> statement-breakpoint
create policy inside_read on open_tables for select to app_user using (not hidden and app.event_public(event_id));
--> statement-breakpoint
create policy crew_read on crew_shifts for select to app_user using (app.has_role(event_id, 'volunteer','mentor','judge','safety'));
--> statement-breakpoint
create policy crew_claims on crew_shift_claims for select to app_user using (exists (select 1 from crew_shifts s where s.id = shift_id));
--> statement-breakpoint
create policy own_claims on crew_shift_claims for all to app_user using (profile_id = app.pid()) with check (profile_id = app.pid());
--> statement-breakpoint

-- Incidents: the person who reported it can add one. Only named safety contacts can read them. Not organisers, not admins.
create policy report on incidents for insert to app_user with check (app.pid() is not null and reporter_id = app.pid());
--> statement-breakpoint
create policy safety_read on incidents for select to app_user using (app.has_role(event_id, 'safety'));
--> statement-breakpoint
create policy safety_update on incidents for update to app_user using (app.has_role(event_id, 'safety')) with check (app.has_role(event_id, 'safety'));
--> statement-breakpoint
create policy safety_notes on incident_notes for select to app_user using (app.safety_of(incident_id));
--> statement-breakpoint
create policy safety_notes_add on incident_notes for insert to app_user with check (app.safety_of(incident_id));
--> statement-breakpoint

create policy staff_read on refunds for select to app_user using (exists (select 1 from payments p where p.id = refunds.payment_id and app.staff(p.event_id)));
--> statement-breakpoint
create policy own_read on refunds for select to app_user using (exists (select 1 from payments p where p.id = refunds.payment_id and p.profile_id = app.pid()));
--> statement-breakpoint
create policy public_read on partners for select to app_user using (is_public or app.any_staff());
--> statement-breakpoint
create policy staff_write on partners for all to app_user using (app.any_staff()) with check (app.any_staff());
--> statement-breakpoint
create policy staff_all on partner_contacts for all to app_user using (app.any_staff()) with check (app.any_staff());
--> statement-breakpoint
create policy staff_all on deliverables for all to app_user using (exists (select 1 from sponsorships s where s.id = sponsorship_id and app.staff(s.event_id)))
  with check (exists (select 1 from sponsorships s where s.id = sponsorship_id and app.staff(s.event_id)));
--> statement-breakpoint
create policy staff_all on partner_enquiries for all to app_user using (app.any_staff()) with check (app.any_staff());
--> statement-breakpoint
create policy staff_all on email_templates for all to app_user using (case when event_id is null then app.is_admin() else app.staff(event_id) end)
  with check (case when event_id is null then app.is_admin() else app.staff(event_id) end);
--> statement-breakpoint
create policy staff_read on email_log for select to app_user using (app.is_admin() or (event_id is not null and app.staff(event_id)));
--> statement-breakpoint
create policy staff_read on audit_log for select to app_user using (app.is_admin() or (event_id is not null and app.staff(event_id)));
--> statement-breakpoint

-- Guards the database keeps whatever the code does.
create or replace function app.guard_application_status() returns trigger language plpgsql as $$ begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status and coalesce(current_setting('app.transition', true), '') <> 'ok' then
    raise exception 'application status can only change through the state module';
  end if;
  return new;
end $$;
--> statement-breakpoint
create trigger guard_application_status before update on applications for each row execute function app.guard_application_status();
--> statement-breakpoint
create or replace function app.append_only() returns trigger language plpgsql as $$ begin
  raise exception '% is append-only', tg_table_name;
end $$;
--> statement-breakpoint
create trigger audit_append_only before update or delete on audit_log for each row execute function app.append_only();
--> statement-breakpoint
create or replace function app.judge_cannot_compete() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if tg_table_name = 'team_members' then
    if exists (select 1 from event_roles where event_id = new.event_id and profile_id = new.profile_id and role = 'judge') then
      raise exception 'judge_cannot_compete';
    end if;
  elsif new.role = 'judge' and exists (select 1 from team_members where event_id = new.event_id and profile_id = new.profile_id) then
    raise exception 'judge_cannot_compete';
  end if;
  return new;
end $$;
--> statement-breakpoint
create trigger judge_cannot_compete before insert on team_members for each row execute function app.judge_cannot_compete();
--> statement-breakpoint
create trigger judge_cannot_compete before insert or update on event_roles for each row execute function app.judge_cannot_compete();
--> statement-breakpoint
create or replace function app.room_has_space() returns trigger language plpgsql security definer set search_path = public as $$
declare total int; used int; begin
  select beds into total from rooms where id = new.room_id for update;
  select count(*) into used from bed_assignments where room_id = new.room_id and id <> new.id;
  if used >= total then raise exception 'room_full'; end if;
  return new;
end $$;
--> statement-breakpoint
create trigger room_has_space before insert or update on bed_assignments for each row execute function app.room_has_space();
--> statement-breakpoint
grant execute on all functions in schema app to app_user;
