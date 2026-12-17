import { devices } from "@playwright/test";

const phone = { serviceWorkers: "block", baseURL: "http://127.0.0.1:4178" };

export default {
  testDir: "tests",
  use: { baseURL: "http://127.0.0.1:4178" },
  projects: [
    { name: "chromium", testMatch: /e2e\.spec\.mjs/, use: { browserName: "chromium" } },
    { name: "desktop", testMatch: /devices\.spec\.mjs/, use: { ...phone, browserName: "chromium", viewport: { width: 1440, height: 900 }, hasTouch: false } },
    { name: "iphone", testMatch: /devices\.spec\.mjs/, use: { ...phone, ...devices["iPhone 15"] } },
    { name: "android", testMatch: /devices\.spec\.mjs/, use: { ...phone, ...devices["Pixel 7"] } },
  ],
  webServer: { command: "npx http-server -p 4178 -c-1 -a 127.0.0.1 .", port: 4178, reuseExistingServer: true },
};
