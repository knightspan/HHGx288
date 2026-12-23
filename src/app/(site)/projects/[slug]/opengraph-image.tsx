import { getProject } from "@/lib/queries";
import { shareImage, shareSize } from "@/lib/share-image";
export const size = shareSize, contentType = "image/png", alt = "Project built at Hacker House Gurgaon";
export default async function Image({ params }: { params: Promise<{ slug: string }> }) { const d = await getProject((await params).slug); return shareImage({ title: d?.p.title ?? "Built in Gurgaon", line: d?.p.summary ?? "", plate: (d?.awards[0]?.title ?? d?.team.name ?? "TWO88").toUpperCase() }); }
