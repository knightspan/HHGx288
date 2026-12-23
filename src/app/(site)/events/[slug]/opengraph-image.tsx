import { getEvent } from "@/lib/queries";
import { shareImage, shareSize } from "@/lib/share-image";
import { shortRange } from "@/lib/time";
export const size = shareSize, contentType = "image/png", alt = "Event at Hacker House Gurgaon";
export default async function Image({ params }: { params: Promise<{ slug: string }> }) { const e = (await getEvent((await params).slug))?.event; return shareImage({ title: e?.title ?? "Hacker House Gurgaon", line: e?.tagline ?? "", plate: e ? `${shortRange(e.startsAt, e.endsAt).toUpperCase()}, ${e.venueName.toUpperCase()}` : "TWO88" }); }
