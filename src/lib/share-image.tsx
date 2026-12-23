import "server-only";
import { ImageResponse } from "next/og";
import { fontFile } from "./certificate";
export const shareSize = { width: 1200, height: 630 };
const INK = "#0A0C2A", COL = ["#C42810", "#00656B", "#FFB81F", "#F2682A", "#3FBDB4"];
/** Truck-art share image: painted border, sun rays, one big headline and a number plate. */
export async function shareImage(o: { title: string; line: string; plate: string }) {
  const [display, body] = await Promise.all([fontFile("rozha-one", "rozha-one-latin-400-normal.woff"), fontFile("mukta", "mukta-latin-800-normal.woff")]);
  const n = o.title.length, size = n < 18 ? 128 : n < 32 ? 100 : n < 50 ? 78 : 60;
  const edge = (top: number) => Array.from({ length: 31 }, (_, i) => <div key={`${top}-${i}`} style={{ position: "absolute", top, left: i * 40 - 8, width: 24, height: 24, background: COL[i % 5], border: "4px solid #FFF6E8", transform: "rotate(45deg)" }} />);
  const petals = Array.from({ length: 12 }, (_, i) => <div key={i} style={{ position: "absolute", left: 925, top: 178, width: 70, height: 250, borderRadius: 40, background: COL[i % 2 ? 3 : 0], transform: `rotate(${i * 30}deg)` }} />);
  const holes = [[0, -60], [57, -18], [35, 48], [-35, 48], [-57, -18], [0, 0]].map(([x, y], i) => <div key={i} style={{ position: "absolute", left: 960 + x! - 13, top: 303 + y! - 13, width: 26, height: 26, borderRadius: 13, background: INK }} />);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#11143F", position: "relative", fontFamily: "Mukta", color: "#FFF6E8" }}>
      {petals}<div style={{ position: "absolute", left: 850, top: 193, width: 220, height: 220, borderRadius: 110, background: "#FFB81F", border: `10px solid ${INK}` }} />{holes}
      <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 44, background: INK, borderBottom: "6px solid #FFB81F" }} />{edge(8)}<div style={{ position: "absolute", bottom: 0, left: 0, width: 1200, height: 44, background: INK, borderTop: "6px solid #FFB81F" }} />{edge(598)}
      <div style={{ position: "absolute", left: 64, top: 76, width: 740, height: 480, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ fontFamily: "Rozha", fontSize: size, lineHeight: 0.98, textShadow: `4px 4px 0 #C42810, 8px 8px 0 ${INK}` }}>{o.title}</div><div style={{ fontSize: 34, lineHeight: 1.25, marginTop: 28 }}>{o.line}</div>
        <div style={{ display: "flex", marginTop: 30 }}><div style={{ background: "#fff", color: INK, border: `6px solid ${INK}`, borderRadius: 10, padding: "6px 22px", fontSize: 32 }}>{o.plate}</div></div></div>
    </div>, { ...shareSize, fonts: [{ name: "Rozha", data: display, weight: 400 }, { name: "Mukta", data: body, weight: 800 }] });
}
