"use client";
import Link from "@/components/ui/link";
export default function Failed({ reset }: { reset: () => void }) {
  return <main className="flex min-h-[70vh] flex-col items-start justify-center gap-6 bg-night px-6 py-20 text-ivory md:px-16"><h1 className="text-[52px] leading-none">Something broke on our side</h1><p className="max-w-[34em] text-[21px]">We have been told about it. Nothing you typed was sent twice. Please try again.</p><div className="flex flex-wrap gap-3"><button type="button" className="btn" onClick={reset}>Try again</button><Link className="btn btn-ghost" href="/">Go to the homepage</Link></div></main>;
}
