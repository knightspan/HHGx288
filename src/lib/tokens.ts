import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { appSecret } from "./env";

export const newToken = (bytes = 24) => randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hmac = (body: string, secret = appSecret()) => createHmac("sha256", secret).update(body).digest("hex");
export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
/** Codes people read aloud: no 0/O, 1/I/L. */
export function readableCode(length = 6): string {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length }, () => letters[randomInt(letters.length)]).join("");
}
export const slugify = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "untitled";
