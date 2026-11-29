import { defineConfig } from "@playwright/test";

// Runs against an already running app (npm run dev / npm start) with a seeded database.
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1,
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: process.env.BASE_URL || "http://localhost:3000", locale: "en-US", viewport: { width: 1280, height: 900 }, trace: "retain-on-failure" },
  reporter: [["list"]],
});
