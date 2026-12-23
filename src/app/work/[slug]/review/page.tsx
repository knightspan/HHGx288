import { sql } from "drizzle-orm";
import { reviewAction } from "../../actions";
import { UserLink } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { asActor } from "@/db/client";
import { crewPage } from "@/lib/crew";
interface Row extends Record<string, unknown> { review_id: string; build_link: string; hard_part: string; will_ship: string; solo: boolean; works: number | null; hard: number | null; realistic: number | null; note: string; tags: string; submitted_at: string | null; is_tie_break: boolean }
const FIVE = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }));
export default async function Review({ params }: { params: Promise<{ slug: string }> }) {
  const { a, e } = await crewPage((await params).slug, ["reviewer"], { staff: false });
  /* The database function returns build and answers only. There is no name in the response to hide. */
  const rows = [...await asActor(a, (tx) => tx.execute<Row>(sql`select * from app.blind_queue(${e.id})`))], left = rows.filter((r) => !r.submitted_at);
  return <><h1 className="mb-2">Read applications</h1><p className="mb-1 text-[18px]"><strong>{left.length} to read</strong>, {rows.length - left.length} done.</p><div className="notice mb-6 max-w-[760px] font-normal"><strong>Reading blind.</strong> You see the build and the answers, nothing else. A build link can still give away who made it. If it does, score the work, not the person. If you know them, tell an organiser and skip it. 1 is not there yet, 3 is good, 5 is rare.</div>
    {rows.length ? <ol className="flex flex-col gap-6">{rows.map((r, i) => <li key={r.review_id} className={`card ${r.submitted_at ? "opacity-90" : ""}`}><div className="mb-3 flex flex-wrap items-center gap-2"><h2>Application {i + 1}</h2><span className="plate">{r.solo ? "Solo" : "With teammates"}</span>{r.is_tie_break ? <span className="plate !bg-marigold">Tie-break: two readers disagreed</span> : null}{r.submitted_at ? <span className="plate !bg-aqua">Scored</span> : null}</div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]"><div className="flex flex-col gap-4 text-[17px]"><p><UserLink href={r.build_link} className="btn btn-white">Open the build</UserLink></p><div><h3>What was hard</h3><p className="whitespace-pre-line">{r.hard_part}</p></div><div><h3>What they will ship</h3><p className="whitespace-pre-line">{r.will_ship}</p></div></div>
        <ActionForm action={reviewAction} submit={r.submitted_at ? "Update" : "Save scores"} fields={[{ name: "id", label: "", type: "hidden", defaultValue: r.review_id }, { name: "works", label: "It works", type: "radio", options: FIVE, defaultValue: r.works }, { name: "hard", label: "It was hard", type: "radio", options: FIVE, defaultValue: r.hard }, { name: "realistic", label: "The plan is realistic", type: "radio", options: FIVE, defaultValue: r.realistic }, { name: "note", label: "Private note", type: "textarea", rows: 2, optional: true, defaultValue: r.note, why: "Organisers read it. The applicant never does." }, { name: "tags", label: "Tags", optional: true, defaultValue: r.tags }]} /></div></li>)}</ol> : <p className="card">Nothing to read right now. Organisers assign applications in batches.</p>}</>;
}
