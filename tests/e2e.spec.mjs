// OPTIONAL, ungetestet (benötigt echten Browser): npm i -D @playwright/test http-server && npx playwright install chromium && npm run test:e2e
import { test, expect } from "@playwright/test";
test("Seite lädt, Rechner rechnet, keine CSP-Violations", async ({ page }) => {
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => { (window.__v = window.__v || []).push(`${e.violatedDirective} ${e.blockedURI}`); }));
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("#statusBanner")).toBeVisible();
  await page.click('#jumpNav a[href="#calculator"]').catch(() => {});
  await page.fill("#calcAccount", "10000"); await page.fill("#calcRisk", "100"); await page.fill("#calcEntry", "100"); await page.fill("#calcStop", "95");
  await expect(page.locator("#calcShares")).toHaveText("20");
  await page.locator("#mlTvChart").scrollIntoViewIfNeeded(); await page.waitForTimeout(4000); // TradingView lazy-load
  const v = await page.evaluate(() => window.__v || []);
  expect(v, "CSP-Violations (TradingView/CoinGecko/alternative.me/Finnhub/Yahoo prüfen)").toEqual([]);
  expect(errors).toEqual([]);
});
