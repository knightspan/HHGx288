/* The deterministic drawing helpers from design-reference/illustrations-source.py, line for line, so the shapes match. */
export const C = { night: "#11143F", night2: "#1B1F5C", ink: "#0A0C2A", vermilion: "#C42810", marigold: "#FFB81F", peacock: "#00656B", aqua: "#3FBDB4", rose: "#FFD2C4", ivory: "#FFF6E8", orange: "#F2682A" } as const;
const r1 = (n: number) => +n.toFixed(1);
export function petals(cx: number, cy: number, n: number, r0: number, rr: number, w: number, cols: readonly string[], sw = 0, sc: string = C.ink, off = 0): string {
  const d = `M${cx} ${cy - r0}C${cx - w} ${r1(cy - r0 - (rr - r0) * .35)} ${r1(cx - w * .8)} ${r1(cy - rr + (rr - r0) * .18)} ${cx} ${cy - rr}C${r1(cx + w * .8)} ${r1(cy - rr + (rr - r0) * .18)} ${cx + w} ${r1(cy - r0 - (rr - r0) * .35)} ${cx} ${cy - r0}z`;
  return Array.from({ length: n }, (_, k) => `<path transform="rotate(${+(off + k * 360 / n).toFixed(2)} ${cx} ${cy})" d="${d}" fill="${cols[k % cols.length]}"${sw ? ` stroke="${sc}" stroke-width="${sw}"` : ""}/>`).join("");
}
export function pball(cx: number, cy: number, r: number, fill: string = C.marigold, dot: string = C.ink): string {
  let d = `<circle cx="${cx}" cy="${cy}" r="${r1(r * .1)}" fill="${dot}"/>`;
  for (const [ring, n, q] of [[.42, 6, .1], [.74, 12, .075]] as const) for (let k = 0; k < n; k++) {
    const t = 2 * Math.PI * k / n + (n === 12 ? .26 : 0);
    d += `<circle cx="${r1(cx + r * ring * Math.sin(t))}" cy="${r1(cy - r * ring * Math.cos(t))}" r="${r1(r * q)}" fill="${dot}"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>${d}`;
}
export const lotus = (cx: number, cy: number, r: number, a: string, b: string, c: string) =>
  petals(cx, cy, 12, r * .2, r, r * .24, [a, b]) + petals(cx, cy, 8, r * .12, r * .62, r * .2, [c], 0, C.ink, 22) + pball(cx, cy, r * .24);
const ring = (cx: number, cy: number, r: number, n: number, d: number, c: string) => Array.from({ length: n }, (_, k) =>
  `<circle cx="${r1(cx + r * Math.cos(2 * Math.PI * k / n))}" cy="${r1(cy + r * Math.sin(2 * Math.PI * k / n))}" r="${d}" fill="${c}"/>`).join("");
export function mark(h: string, crown: string, ball: string, dot: string): string {
  const H = (x: number) => `<path d="M${x} 86h26v46h36v-46h26v120h-26v-48h-36v48h-26z" fill="${h}"/>`;
  return `<path d="M18 76V63C18 50 33 44 48 47 53 33 71 27 85 33 92 19 107 15 120 3 133 15 148 19 155 33 169 27 187 33 192 47 207 44 222 50 222 63V76z" fill="${crown}"/>${pball(120, 49, 15, ball, dot)}<circle cx="75" cy="58" r="6" fill="${ball}"/><circle cx="165" cy="58" r="6" fill="${ball}"/><circle cx="43" cy="63" r="4" fill="${ball}"/><circle cx="197" cy="63" r="4" fill="${ball}"/>${H(28)}${H(124)}${pball(72, 184, 15, ball, dot)}${pball(168, 184, 15, ball, dot)}<rect x="18" y="214" width="204" height="14" rx="4" fill="${crown}"/>`;
}
export const paddle = (x: number, y: number, rot: number, f: string, star: string, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="-13" y="88" width="26" height="104" rx="10" fill="${C.marigold}" stroke="${C.ink}" stroke-width="7"/><path d="M-13 112h26M-13 132h26M-13 152h26" stroke="${C.ink}" stroke-width="5"/><rect x="-66" y="-100" width="132" height="200" rx="54" fill="${f}" stroke="${C.ink}" stroke-width="8"/><rect x="-51" y="-85" width="102" height="170" rx="40" fill="none" stroke="${C.marigold}" stroke-width="5"/>${petals(0, 0, 12, 14, 44, 9, [star, C.marigold])}${pball(0, 0, 16)}</g>`;
const steps = (a: number, b: number, s: number) => Array.from({ length: Math.ceil((b - a) / s) }, (_, i) => a + i * s);
export const rally = () => `<path d="M170 330H1030L1150 376H50z" fill="${C.vermilion}" stroke="${C.ivory}" stroke-width="6"/><path d="M452 330L424 376M748 330L776 376M170 330H1030" stroke="${C.ivory}" stroke-width="6"/><rect x="592" y="196" width="16" height="172" fill="${C.marigold}" stroke="${C.ink}" stroke-width="4"/><path d="M430 226H770V340H430z" fill="${C.ink}" opacity=".75"/><path d="${steps(450, 770, 20).map((x) => `M${x} 226V340`).join("")}${steps(246, 340, 19).map((y) => `M430 ${y}H770`).join("")}" stroke="${C.ivory}" stroke-width="2" opacity=".6"/><path d="M424 226H776" stroke="${C.ivory}" stroke-width="13"/><g class="hitl" style="transform-origin:150px 330px">${paddle(190, 170, 18, C.orange, C.rose, .95)}</g><g class="hitr" style="transform-origin:1050px 330px">${paddle(1010, 170, -18, C.aqua, C.vermilion, .95)}</g><g class="bx"><g class="by"><g transform="translate(600 60)">${pball(0, 0, 32)}</g></g></g>`;
export type MedallionKind = "eye" | "tools" | "drone";
export function medallion(kind: MedallionKind): string {
  const { marigold: M, ink: K, vermilion: V, ivory: I, peacock: P, aqua: P2 } = C;
  const base = petals(150, 150, 24, 96, 142, 17, [M, C.orange]) + `<circle cx="150" cy="150" r="104" fill="${K}"/><circle cx="150" cy="150" r="94" fill="${C.night}" stroke="${M}" stroke-width="4"/>` + ring(150, 150, 84, 36, 2.6, C.rose);
  if (kind === "eye") return base + `<path d="M78 150C104 108 196 108 222 150C196 192 104 192 78 150z" fill="${I}" stroke="${V}" stroke-width="6"/><circle cx="150" cy="150" r="31" fill="${P}"/><circle cx="150" cy="150" r="15" fill="${K}"/><circle cx="160" cy="140" r="7" fill="#fff"/><path d="M96 112C124 84 176 84 204 112" fill="none" stroke="${M}" stroke-width="8" stroke-linecap="round"/>`;
  if (kind === "tools") {
    const s = (c: string, r: number) => `<g transform="rotate(${r} 150 150)"><path d="M141 126h18v82a9 9 0 0 1-18 0z" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M126 84c-10 24 2 44 24 48 22-4 34-24 24-48l-8 26h-32z" fill="${c}" stroke="${K}" stroke-width="3"/></g>`;
    return base + s(P2, 42) + s(M, -42);
  }
  const r = (x: number, y: number) => `<path d="M150 150L${x} ${y}" stroke="${I}" stroke-width="9"/>${petals(x, y, 6, 3, 26, 8, [M, V])}<circle cx="${x}" cy="${y}" r="6" fill="${I}"/>`;
  return base + r(108, 112) + r(192, 112) + r(108, 188) + r(192, 188) + `<rect x="126" y="126" width="48" height="48" rx="14" fill="${V}" stroke="${I}" stroke-width="5"/>${pball(150, 150, 15)}`;
}
export const bandPattern = (id: string, a: string, b: string, c: string) => `<defs><pattern id="${id}" width="72" height="44" patternUnits="userSpaceOnUse"><path d="M0 2h72M0 42h72" stroke="${c}" stroke-width="4"/><path d="M36 8l20 14-20 14-20-14z" fill="${a}"/><path d="M36 14l11 8-11 8-11-8z" fill="${c}"/><circle cx="36" cy="22" r="3" fill="${C.ink}"/><path d="M0 12c7 4 7 16 0 20c-7-4-7-16 0-20zM72 12c7 4 7 16 0 20c-7-4-7-16 0-20z" fill="${b}"/><circle cx="12" cy="22" r="2.5" fill="${c}"/><circle cx="60" cy="22" r="2.5" fill="${c}"/></pattern></defs><rect width="100%" height="44" fill="url(#${id})"/>`;
export const crown = (accent: string) => `<path d="M0 90V52C0 36 20 30 38 34 46 14 74 8 98 16 116-2 136 8 150 0 164 8 184-2 202 16 226 8 254 14 262 34 280 30 300 36 300 52V90z" fill="${C.ink}"/><path d="M8 90V55C8 43 26 38 44 42 52 23 78 17 101 25 118 10 138 17 150 10 162 17 182 10 199 25 222 17 248 23 256 42 274 38 292 43 292 55V90z" fill="${accent}"/><g transform="translate(150 58)">${lotus(0, 0, 25, accent !== C.vermilion ? C.vermilion : C.marigold, C.orange, C.rose)}</g>`;
