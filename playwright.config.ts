import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: process.env.PW_BROWSER === "webkit" ? "**/webkit.spec.ts" : ["**/geometry.spec.ts", "**/studio.spec.ts"],
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3000", browserName: process.env.PW_BROWSER === "webkit" ? "webkit" : "chromium", ...(process.env.PW_BROWSER === "webkit" ? {} : { channel: "chrome" }), viewport: { width: 1440, height: 1000 }, trace: "retain-on-failure", screenshot: "only-on-failure" },
  reporter: [["list"], ["html", { open: "never" }]],
  webServer: { command: "npm run dev -- --hostname 127.0.0.1", url: "http://127.0.0.1:3000", reuseExistingServer: true, timeout: 60000 },
});
