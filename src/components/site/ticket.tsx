import QRCode from "qrcode";
import { C, HHMark, Lotus, PatternBand } from "../art";
import type { PublicEvent } from "@/lib/queries";
import { clock, day } from "@/lib/time";

/** The pass. Big QR, high contrast, readable at arm's length in a basement. */
export async function Ticket({ e, name, code, inside }: { e: PublicEvent; name: string; code: string; inside: boolean }) {
  const svg = await QRCode.toString(code, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0A0C2A", light: "#FFFFFF" } });
  return (
    <article data-pass aria-label={`Ticket for ${e.title}`} className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[22px] border-8 border-ink bg-ivory text-ink">
      <PatternBand />
      <div className="flex items-center justify-between gap-3 px-6 pt-5"><HHMark className="w-14" h={C.ink} /><span className="plate plate-sm" style={{ background: inside ? "#3FBDB4" : "#FFB81F" }}>{inside ? "Checked in" : "Admit one"}</span></div>
      <div className="px-6 pt-3 text-center"><p className="display text-[34px] leading-[1.05]">{e.title}</p><p className="mt-1 font-bold">{day(e.startsAt)}, {clock(e.startsAt)}</p></div>
      <div role="img" aria-label="QR code. Show this at the door." className="mx-auto mt-4 w-[min(270px,74%)] rounded-xl border-4 border-ink bg-white p-2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="flex items-center justify-center gap-4 px-6 pt-4 pb-6"><Lotus className="w-9" /><p className="text-[24px] leading-tight font-extrabold">{name}</p><Lotus className="w-9" /></div>
    </article>
  );
}
