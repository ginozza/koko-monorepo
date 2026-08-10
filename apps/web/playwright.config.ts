import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["html", { open: "never" }], ["list"]],
  timeout: 30000,
  expect: { timeout: 10000 },

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    // Auth setup — runs first, saves storage states
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },

    // Instructor tests — use instructor auth
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/instructor.json",
      },
      dependencies: ["setup"],
      testMatch: ["**/auth-flows*.ts", "**/content-management*.ts"],
    },

    // Student tests — use student auth
    {
      name: "student",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/student.json",
      },
      dependencies: ["setup"],
      testMatch: ["**/course-workspace*.ts"],
    },
  ],
});
