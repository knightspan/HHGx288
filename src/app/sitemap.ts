import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { eventProjects, listBuilders, listEvents } from "@/lib/queries";
/* Read on every request, so a new event appears without a new build. */
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const events = await listEvents(), done = events.filter((e) => ["ended", "archived"].includes(e.status)), projects = (await Promise.all(done.map((e) => eventProjects(e.id)))).flat();
  return ["", "/events", "/venue", "/partners", "/builders", "/about", "/playbook", "/faq", "/code-of-conduct", "/privacy", "/terms", "/refunds", ...events.map((e) => `/events/${e.slug}`), ...done.map((e) => `/events/${e.slug}/projects`), ...projects.map((p) => `/projects/${p.slug}`), ...(await listBuilders()).map((b) => `/builders/${b.handle}`)].map((p) => ({ url: `${env.SITE_URL}${p}` }));
}
