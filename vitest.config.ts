import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const alias = { "@": resolve(import.meta.dirname, "src") };
export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], sequence: { groupOrder: 0 } } },
      { resolve: { alias }, test: { name: "db", include: ["tests/db/**/*.test.ts"], globalSetup: ["tests/db/global.ts"], setupFiles: ["tests/db/worker.ts"], testTimeout: 20_000, hookTimeout: 30_000, maxWorkers: 4, sequence: { groupOrder: 1 } } },
    ],
  },
});
