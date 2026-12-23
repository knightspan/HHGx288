import { sql } from "drizzle-orm";
import { asVisitor } from "@/db/client";
export async function GET() { try { await asVisitor((tx) => tx.execute(sql`select 1`)); return Response.json({ ok: true }); } catch { return Response.json({ ok: false }, { status: 503 }); } }
