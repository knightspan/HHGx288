/* Kept apart from lib/env.ts: scripts choose DATABASE_URL after loading this file, and settings are read only once. */
export const onThisMachine = (url: string | undefined) => {
  try { return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url!).hostname); } catch { return false; }
};
/** Everything sent to a database on another machine is encrypted, unless the address itself sets sslmode. */
export const databaseTls = (url: string): { ssl?: "require" } => (onThisMachine(url) || /[?&]sslmode=/.test(url) ? {} : { ssl: "require" });
