export default { testDir: "tests", testMatch: /e2e\.spec\.mjs/, use: { baseURL: "http://127.0.0.1:4178" },
  webServer: { command: "npx http-server -p 4178 -c-1 -a 127.0.0.1 .", port: 4178, reuseExistingServer: true } };
