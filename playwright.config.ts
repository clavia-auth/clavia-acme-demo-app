import { defineConfig } from "@playwright/test";

// A smoke test of the built application, with no Clavia behind it: what a visitor without a session sees. The
// sign-in flow itself is covered against a real Clavia by the scenarios in docs/scenarios.md.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: `npm run build && npx next start --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      // Read at the first request, never at build time; nothing here is reached by these tests.
      CLAVIA_ISSUER: "https://auth.example.test",
      CLAVIA_CLIENT_ID: "smoke",
      CLAVIA_CLIENT_SECRET: "not-a-real-secret",
      CLAVIA_APP_URL: `http://127.0.0.1:${PORT}`,
      CLAVIA_SESSION_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      ACME_API_URL: "https://api.example.test",
    },
  },
});
