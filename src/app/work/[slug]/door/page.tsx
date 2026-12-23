import { Door } from "@/components/crew/door";
import { crewPage } from "@/lib/crew";
/* The page itself holds no names. They come from the door API and stay on this phone until the event ends. */
export default async function DoorPage({ params }: { params: Promise<{ slug: string }> }) { const { e } = await crewPage((await params).slug, ["volunteer"]); return <Door slug={e.slug} title={e.title} />; }
