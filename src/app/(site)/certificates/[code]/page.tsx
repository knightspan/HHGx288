import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Lotus, PatternBand } from "@/components/art";
import { PageHero, Section } from "@/components/site/chrome";
import { ShareButton } from "@/components/ui/bits";
import { getCertificate } from "@/lib/certificate";
import { dateRange } from "@/lib/time";
type P = { params: Promise<{ code: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const c = await getCertificate((await params).code); return c ? { title: `Certificate: ${c.name}`, robots: { index: false } } : {}; }
export default async function Certificate({ params }: P) {
  const c = await getCertificate((await params).code);
  if (!c) notFound();
  return <><PageHero title="This certificate is real" intro="We issued it, and this page proves it." /><main id="main"><Section tone="rose" tight><article className="mx-auto max-w-[820px] overflow-hidden rounded-[22px] border-8 border-ink bg-ivory text-center"><PatternBand /><div className="px-6 py-12"><Lotus className="mx-auto mb-5 w-16" /><p className="text-[20px]">This is to say that</p><h2 className="h2-s my-3">{c.name}</h2><p className="text-[20px]">came to</p><p className="display my-3 text-[34px] leading-tight">{c.title}</p><p className="font-bold">{dateRange(c.startsAt, c.endsAt)}</p><p>{c.venueName}, {c.venueAddress}</p>{c.project ? <p className="mt-5 text-[20px]">and shipped <strong>{c.project}</strong></p> : null}<p className="mt-7"><span className="plate plate-sm">{c.code}</span></p></div><PatternBand /></article>
    <div className="mt-9 flex flex-wrap justify-center gap-3"><a className="btn" href={`/certificates/${c.code}/pdf`}>Download the PDF</a><ShareButton title={`Certificate: ${c.name}`} path={`/certificates/${c.code}`} className="btn btn-white" /><Link className="btn btn-white" href="/events">See the next event</Link></div></Section></main></>;
}
