import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { env, isProduction } from "../lib/env";
import { UserError } from "../lib/errors";
import { hmac, newToken, sameText } from "../lib/tokens";

/* Private image storage: a Supabase bucket, or .data/uploads locally. Files are only reachable through short-lived signed links. */
const BUCKET = "project-media";
const MAX_BYTES = 6 * 1024 * 1024;
const onSupabase = () => !!(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SECRET_KEY);
async function bucket() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).storage.from(BUCKET);
}
const root = () => resolve(".data/uploads");
const localPath = (path: string) => { if (!/^[\w-]+\/[\w-]+\.webp$/.test(path)) throw new Error("bad path"); return join(root(), path); };

/** Re-encodes to WebP. That checks it really is an image, and drops location and every other piece of metadata. */
export async function storeImage(folder: string, file: File): Promise<{ path: string; width: number; height: number }> {
  if (file.size > MAX_BYTES) throw new UserError("That image is larger than 6 MB.", "file");
  if (!["image/png", "image/jpeg", "image/webp", "image/avif"].includes(file.type)) throw new UserError("Use a PNG, JPEG, WebP or AVIF image.", "file");
  const { default: sharp } = await import("sharp");
  let out: { data: Buffer; info: { width: number; height: number } };
  try { out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true }); }
  catch { throw new UserError("We could not read that image. Try saving it again as a PNG.", "file"); }
  const path = `${folder}/${newToken(12)}.webp`;
  if (onSupabase()) {
    const { error } = await (await bucket()).upload(path, out.data, { contentType: "image/webp" });
    if (error) throw error;
  } else {
    if (isProduction) throw new Error("File storage is not configured.");
    await mkdir(dirname(localPath(path)), { recursive: true });
    await writeFile(localPath(path), out.data);
  }
  return { path, width: out.info.width, height: out.info.height };
}
export async function signedUrl(path: string, seconds = 3600): Promise<string> {
  if (onSupabase()) return (await (await bucket()).createSignedUrl(path, seconds)).data?.signedUrl ?? "";
  const until = Math.floor(Date.now() / 1000) + seconds;
  return `/api/files/${path}?until=${until}&sig=${hmac(`${path}:${until}`)}`;
}
export async function readLocal(path: string, until: string, sig: string): Promise<Buffer | null> {
  if (onSupabase() || Number(until) < Date.now() / 1000 || !sameText(hmac(`${path}:${until}`), sig)) return null;
  return readFile(localPath(path)).catch(() => null);
}
export async function deleteImage(path: string) {
  if (onSupabase()) await (await bucket()).remove([path]); else await rm(localPath(path), { force: true });
}
