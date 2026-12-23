import { afterEach, describe, expect, it, vi } from "vitest";
import { databaseTls } from "@/db/tls";
import { missingSettings, readEnv } from "@/lib/env";

const built = { NODE_ENV: "production" }, live = { ...built, VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "house.example", VERCEL_URL: "house-abc.vercel.app" };
const preview = { ...live, VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "house-git-x.vercel.app" };

describe("what kind of copy this is", () => {
  it.each([
    ["a laptop with no settings", {}, "development"],
    ["a built copy that says nothing", built, "production"],
    ["a built copy that says it is a test", { ...built, APP_ENV: "test", SITE_URL: "http://localhost:3100" }, "test"],
    ["a built copy on a laptop in development mode", { ...built, APP_ENV: "development", SITE_URL: "http://localhost:3000" }, "development"],
    ["a public address left in development mode", { ...built, APP_ENV: "development", SITE_URL: "https://house.example" }, "production"],
    ["Vercel with APP_ENV forgotten", live, "production"],
    ["Vercel with APP_ENV empty", { ...live, APP_ENV: "" }, "production"],
    ["Vercel with .env.example pasted in", { ...live, APP_ENV: "development", SITE_URL: "http://localhost:3000" }, "production"],
    ["Vercel in test mode", { ...live, APP_ENV: "test" }, "production"],
    ["Vercel, where the owner chose preview", { ...live, APP_ENV: "preview" }, "preview"],
    ["a Vercel preview with APP_ENV forgotten", preview, "preview"],
    ["a Vercel preview left in development mode", { ...preview, APP_ENV: "development" }, "preview"],
    ["`vercel dev` on a laptop", { NODE_ENV: "development", VERCEL: "1", VERCEL_ENV: "development" }, "development"],
  ])("%s", (_, raw, expected) => expect(readEnv(raw).APP_ENV).toBe(expected));
  it("refuses a word it does not know", () => expect(() => readEnv({ APP_ENV: "prod" })).toThrow());
});

describe("the site's own address", () => {
  it.each([
    ["a laptop", {}, "http://localhost:3000"],
    ["the address you set, without its last slash", { ...live, SITE_URL: "https://mine.example/" }, "https://mine.example"],
    ["Vercel's production address", live, "https://house.example"],
    ["a pasted localhost value on Vercel", { ...live, SITE_URL: "http://localhost:3000" }, "https://house.example"],
    ["a preview's own address", preview, "https://house-git-x.vercel.app"],
  ])("%s", (_, raw, expected) => expect(readEnv(raw).SITE_URL).toBe(expected));
});

describe("missing settings", () => {
  const names = (raw: Record<string, string>) => missingSettings(readEnv(raw)).map((m) => m.split(":")[0]);
  it("asks nothing of a laptop", () => expect(names({})).toEqual([]));
  it("lists what an empty live copy needs", () => expect(names(live)).toEqual(["DATABASE_URL", "APP_SECRET", "CRON_SECRET",
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY", "EMAIL_MODE=live and RESEND_API_KEY", "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET"]));
  it("needs Turnstile only away from Vercel", () => {
    expect(names({ ...built, SITE_URL: "https://house.example" })).toContain("NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY");
    expect([readEnv(live).BOT_CHECK, readEnv({ ...live, TURNSTILE_SECRET_KEY: "x" }).BOT_CHECK, readEnv({}).BOT_CHECK, readEnv(built).BOT_CHECK]).toEqual(["vercel", "turnstile", "none", "none"]);
  });
  it("never prints a value", () => expect(missingSettings(readEnv({ ...live, TURNSTILE_SECRET_KEY: "hush", RAZORPAY_KEY_SECRET: "quiet" })).join()).not.toMatch(/hush|quiet/));
});

describe("the signing secret", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const secretFor = async (raw: Record<string, string>) => {
    vi.resetModules();
    for (const [k, v] of Object.entries({ APP_ENV: "", APP_SECRET: "", ...raw })) vi.stubEnv(k, v);
    return (await import("@/lib/env")).appSecret;
  };
  it("has a stand-in on a laptop only", async () => {
    expect((await secretFor({ NODE_ENV: "development" }))()).toContain("local");
    for (const raw of [built, live, preview]) expect(await secretFor(raw)).toThrow("APP_SECRET");
    expect((await secretFor({ ...live, APP_SECRET: "mine" }))()).toBe("mine");
  });
});

describe("pretend payments", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  it("are believed on a laptop only", async () => {
    const believed = async (raw: Record<string, string>) => {
      vi.resetModules();
      for (const [k, v] of Object.entries({ APP_ENV: "", RAZORPAY_KEY_ID: "", RAZORPAY_WEBHOOK_SECRET: "", ...raw })) vi.stubEnv(k, v);
      const p = await import("@/adapters/payments");
      return p.verifyWebhook("{}", p.signFake("{}"));
    };
    expect(await believed({ NODE_ENV: "development" })).toBe(true);
    for (const raw of [built, live, preview, { ...live, APP_ENV: "preview" }]) expect(await believed(raw)).toBe(false);
  });
});

describe("the database connection", () => {
  it.each([
    ["postgresql://a:b@127.0.0.1:54388/hhg", {}], ["postgresql://a:b@localhost/hhg", {}],
    ["postgresql://a:b@pooler.example:6543/postgres", { ssl: "require" }],
    ["postgresql://a:b@pooler.example:6543/postgres?sslmode=verify-full", {}],
  ])("%s", (url, expected) => expect(databaseTls(url)).toEqual(expected));
});
