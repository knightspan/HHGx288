import { certificatePdf, getCertificate } from "@/lib/certificate";
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const c = await getCertificate((await params).code);
  if (!c) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(await certificatePdf(c)), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${c.code}.pdf"` } });
}
