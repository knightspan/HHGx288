import { defineConfig } from "@playwright/test";
/* Started by scripts/e2e.ts, which builds the app and gives it its own database. */
export default defineConfig({
  testDir: "tests/e2e", timeout: 60_000, expect: { timeout: 10_000 }, fullyParallel: false, workers: 4, retries: 0, forbidOnly: !!process.env.CI,
  /* On GitHub, each failure is also written on the run itself, where it can be read without the full log. */
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: { actionTimeout: 12_000, baseURL: process.env.E2E_URL ?? "http://localhost:3100", viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: "reduce" }, trace: "retain-on-failure", ...(process.env.CI ? {} : { channel: "chrome" }) },
});
