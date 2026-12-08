import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

import { AUTH_FILE } from "./e2e/auth-file";

// Read `.env.local` the way Next.js does, so the Supabase settings live in one place.
loadEnvConfig(process.cwd());

const isCI = Boolean(process.env.CI);
const port = Number(process.env.E2E_PORT ?? 3100);
const externalBaseUrl = process.env.E2E_BASE_URL;
const baseURL = externalBaseUrl ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  forbidOnly: isCI,
  fullyParallel: true,
  projects: [
    // Signs a new learner up once. The projects below start from that signed-in state.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      dependencies: ["setup"],
      name: "desktop",
      testIgnore: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_FILE },
    },
    {
      dependencies: ["setup"],
      name: "mobile",
      testMatch: /learner-demo-path\.spec\.ts/,
      use: { ...devices["Pixel 7"], storageState: AUTH_FILE },
    },
  ],
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  retries: isCI ? 1 : 0,
  testDir: "./e2e",
  use: { baseURL, trace: "on-first-retry" },
  // Start the app unless a base URL was supplied. Tests run against a production build, which is what ships and
  // hydrates predictably, instead of the dev server.
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${port}`,
        reuseExistingServer: !isCI,
        timeout: 300_000,
        url: baseURL,
      },
});
