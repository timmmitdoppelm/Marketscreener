export default { testDir: "tests", testMatch: /e2e\.spec\.mjs/, use: { baseURL: "http://localhost:8080" },
  webServer: { command: "npx http-server -p 8080 -c-1 .", port: 8080, reuseExistingServer: true } };
