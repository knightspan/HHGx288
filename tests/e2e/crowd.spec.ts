import { as, base, eventId, expect, MEETUP, sql, test } from "./kit";
/* Fifty phones open the live page at the same moment, three times over, while two doors sync. Nobody may see an error. */
test("fifty phones and two doors at once", async ({ browser }) => {
  test.setTimeout(120_000);
  const id = await eventId(MEETUP), door = await as(browser, "demo.person111@example.com"), cookie = (await door.context().cookies())[0]!, times: number[] = [], bad: string[] = [];
  const guests = await sql<{ token: string }[]>`with p as (select r.profile_id, gen_random_uuid()::text as t from registrations r where r.event_id = ${id} and r.status in ('confirmed', 'checked_in') limit 50), i as (insert into access_tokens (token_hash, kind, mode, profile_id, verified, expires_at) select encode(sha256(t::bytea), 'hex'), 'session', 'guest', profile_id, true, now() + interval '1 hour' from p) select t as token from p`;
  const get = async (path: string, token: string) => { const at = performance.now(), r = await fetch(base + path, { headers: { cookie: `hh_session=${token}` } }), body = await r.text(); times.push(performance.now() - at); if (r.status !== 200 || !body) bad.push(`${r.status} ${path}`); return body; };
  const crowd = Array.from({ length: 50 }, (_, i) => guests[i % guests.length]!.token);
  for (let round = 0; round < 3; round++) await Promise.all([...crowd.map((t) => get(`/events/${MEETUP}/live`, t)), get(`/api/door/${MEETUP}`, cookie.value), get(`/api/door/${MEETUP}`, cookie.value)]);
  expect(bad).toEqual([]); times.sort((a, b) => a - b); const at = (q: number) => Math.round(times[Math.floor(times.length * q)]!);
  console.log(`    ${times.length} requests in bursts of 52: half within ${at(0.5)} ms, 95% within ${at(0.95)} ms, slowest ${Math.round(times.at(-1)!)} ms`);
  expect(at(0.95)).toBeLessThan(10_000); await door.context().close();
});
