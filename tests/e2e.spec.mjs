// OPTIONAL, ungetestet (benötigt echten Browser): npm i -D @playwright/test http-server && npx playwright install chromium && npm run test:e2e
import { test, expect } from "@playwright/test";
test("Seite lädt, Historie, Watchlist, Chart-iframe, keine CSP-Violations", async ({ page }) => {
  const leaked = [];
  page.on("request", (r) => {
    if (/corsproxy|allorigins|tv\.js|s3\.tradingview/.test(r.url())) leaked.push(r.url());
  });
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("pulse_gate_ok", "1");
      localStorage.setItem("pulse_watch", JSON.stringify(["AAPL", "ZZZZ"]));
    } catch (_) {}
    document.addEventListener("securitypolicyviolation", (e) => { (window.__v = window.__v || []).push(`${e.violatedDirective} ${e.blockedURI}`); });
  });
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("#statusBanner")).toBeVisible();
  await expect(page.locator("#regimeHistHint")).toContainText(/letzte \d+ Tage/);
  await expect(page.locator('#watchTable tr[data-sym="AAPL"] td').nth(1)).toHaveAttribute("title", "Stand aus data.json");
  await expect(page.locator('#watchTable tr[data-sym="ZZZZ"] td').nth(1)).toHaveAttribute("title", /Yahoo|Nicht im Datenlauf/, { timeout: 15000 });
  await page.click('#jumpNav a[href="#calculator"]').catch(() => {});
  await page.fill("#calcAccount", "10000"); await page.fill("#calcRisk", "100"); await page.fill("#calcEntry", "100"); await page.fill("#calcStop", "95");
  await expect(page.locator("#calcShares")).toHaveText("20");
  await page.locator("#mlTvChart").scrollIntoViewIfNeeded();
  const src = await page.locator("#mlTvChart iframe").getAttribute("src");
  expect(src).toContain("https://s.tradingview.com/widgetembed/?");
  await page.setViewportSize({ width: 390, height: 800 });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
  const v = await page.evaluate(() => window.__v || []);
  expect(v, "CSP-Violations im Elterndokument").toEqual([]);
  expect(leaked, "Proxy oder TradingView-Skript").toEqual([]);
  expect(errors).toEqual([]);
});
