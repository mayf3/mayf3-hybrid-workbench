import { defineConfig } from "@playwright/test";

const port = process.env.DESIGN_TEST_PORT ?? "6007";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e-design",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm exec http-server public -a 127.0.0.1 -p ${port} --silent`,
    url: `${baseURL}/candidates/aso-a.html`,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
