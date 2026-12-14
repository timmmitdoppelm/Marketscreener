// Chromium: npm install && npx playwright install chromium && npm run test:e2e
import { readFileSync } from "node:fs";
import { test, expect, devices } from "@playwright/test";

test.use({ serviceWorkers: "block", hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(api\.coingecko\.com|api\.alternative\.me|query1\.finance\.yahoo\.com|s\.tradingview\.com)\//, (route) => route.abort());
  await page.addInitScript(() => sessionStorage.setItem("pulse_gate_ok", "1"));
});

test("Die Sektionsleiste folgt dem Bereich im Blick", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const current = () => page.locator("#jumpNav a[aria-current='true']").getAttribute("href");
  const go = (id) => page.evaluate((id) => {
    document.documentElement.style.scrollBehavior = "auto";
    const el = document.getElementById(id);
    const nav = document.querySelector("#jumpBar").getBoundingClientRect().height;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - nav - 8);
  }, id);
  await expect.poll(current).toBe("#overview");
  for (const [id, num] of [["health", "03"], ["screener", "06"], ["calculator", "07"], ["journal", "12"]]) {
    await go(id);
    await expect.poll(current).toBe("#" + id);
    await expect(page.locator("#jumpLive")).toContainText(num);
    await expect.poll(() => page.locator(`#jumpNav a[href="#${id}"]`).evaluate((el) => {
      const bar = document.querySelector("#jumpBar").getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const name = el.querySelector("span").getBoundingClientRect();
      return bar.top <= 1 && box.top >= bar.top - 1 && box.bottom <= bar.bottom + 1 && box.left >= -1 && box.right <= 391 && name.width > 8 && document.documentElement.scrollWidth <= 390;
    })).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await go("health");
  await expect.poll(current).toBe("#health");
  await expect(page.locator('#jumpNav a[href="#health"]')).toContainText("Index Health");
});

const { defaultBrowserType: _androidBrowser, ...pixel7 } = devices["Pixel 7"];

test.describe("Android", () => {
  test.use(pixel7);
  test("Die Leiste bleibt beim Wischen im sichtbaren Bereich", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; });
    const session = await page.context().newCDPSession(page);
    let sawLater = false;
    for (let i = 0; i < 6; i++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 700 }] });
      for (let y = 700; y >= 160; y -= 45) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y }] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(180);
      const info = await page.evaluate(() => {
        const bar = document.querySelector("#jumpBar").getBoundingClientRect();
        const vv = window.visualViewport;
        const active = document.querySelector("#jumpNav a.active");
        const link = active.getBoundingClientRect();
        const name = active.querySelector("span").getBoundingClientRect();
        return {
          topGap: Math.abs(bar.top - vv.offsetTop),
          inVisual: bar.bottom <= vv.offsetTop + vv.height + 2,
          nameVisible: name.width > 8 && link.left >= -1 && link.right <= vv.width + 1 && name.top >= bar.top - 1 && name.bottom <= bar.bottom + 2,
          buttonInside: (() => {
            const btn = document.querySelector("#chatOpen").getBoundingClientRect();
            return btn.height >= 44 && btn.left >= vv.offsetLeft - 1 && btn.right <= vv.offsetLeft + vv.width + 1 && btn.top >= vv.offsetTop - 1 && btn.bottom <= vv.offsetTop + vv.height + 1;
          })(),
          active: active.getAttribute("href"),
          label: active.innerText.replace(/\s+/g, " ").trim(),
        };
      });
      expect(info.topGap).toBeLessThan(3);
      expect(info.inVisual).toBe(true);
      expect(info.nameVisible).toBe(true);
      expect(info.buttonInside).toBe(true);
      expect(info.label).toMatch(/^\d{2} \S/);
      if (info.active !== "#overview") sawLater = true;
    }
    expect(sawLater).toBe(true);
    const inBar = await page.evaluate(() => {
      const button = document.querySelector("#chatOpen").getBoundingClientRect();
      const bar = document.querySelector("#jumpBar").getBoundingClientRect();
      return button.top >= bar.top - 1 && button.bottom <= bar.bottom + 1 && button.right <= bar.right + 1 && button.height >= 44;
    });
    expect(inBar).toBe(true);
    await page.evaluate(() => document.querySelector("#chatOpen").click());
    await expect(page.locator("#chatPanel")).toBeVisible();
    const panelFit = await page.evaluate(() => {
      const panel = document.querySelector("#chatPanel").getBoundingClientRect();
      const vv = window.visualViewport;
      return panel.height > 120 && panel.left >= vv.offsetLeft - 1 && panel.right <= vv.offsetLeft + vv.width + 1 && panel.top >= vv.offsetTop - 1 && panel.bottom <= vv.offsetTop + vv.height + 1;
    });
    expect(panelFit).toBe(true);
  });
});

test.describe("Android quer", () => {
  test.use({ ...pixel7, viewport: { width: 915, height: 412 } });
  test("Der aktive Bereich zeigt Zahl und Namen", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      const el = document.getElementById("screener");
      const nav = document.querySelector("#jumpBar").getBoundingClientRect().height;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - nav - 8);
    });
    await expect.poll(() => page.locator("#jumpNav a[aria-current='true']").innerText()).toContain("Screener");
    const fit = await page.evaluate(() => {
      const link = document.querySelector("#jumpNav a.active");
      const box = link.getBoundingClientRect();
      const w = window.visualViewport.width;
      const name = link.querySelector("span").getBoundingClientRect();
      return box.left >= -1 && box.right <= w + 1 && name.width > 8;
    });
    expect(fit).toBe(true);
  });
});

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
  await expect(page.locator("#regimeHistHint")).toContainText(/Diagramm: \d+ Datumspunkte/);
  await expect(page.locator("#scoreHistoryHint")).toContainText(/Tabelle: \d+ von \d+ gespeicherten Datumspunkten/);
  await expect(page.locator('#watchTable tr[data-sym="AAPL"] .watch-source')).toHaveText("Datenstand");
  await expect(page.locator('#watchTable tr[data-sym="ZZZZ"] .watch-source')).toHaveText("Kein Kurs verfügbar");
  await page.click('#jumpNav a[href="#calculator"]').catch(() => {});
  await page.fill("#calcAccount", "10000"); await page.fill("#calcRisk", "100"); await page.fill("#calcEntry", "100"); await page.fill("#calcStop", "95");
  await expect(page.locator("#calcShares")).toHaveText("20");
  await page.locator("#mlTvChart").scrollIntoViewIfNeeded();
  const src = await page.locator("#mlTvChart iframe").getAttribute("src");
  expect(src).toContain("https://s.tradingview.com/widgetembed/?");
  await page.setViewportSize({ width: 390, height: 800 });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
  expect(await page.locator("#watchAddBtn").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  const v = await page.evaluate(() => window.__v || []);
  expect(v, "CSP-Violations im Elterndokument").toEqual([]);
  expect(leaked, "Proxy oder TradingView-Skript").toEqual([]);
  expect(errors).toEqual([]);
});

test("Aktualisierung übernimmt neue Kurse und behält sie bei einem Fehler", async ({ page }) => {
  const data = JSON.parse(readFileSync(new URL("../data.json", import.meta.url), "utf8"));
  const updated = structuredClone(data);
  updated.meta.generated = new Date(Date.parse(data.meta.generated) + 60_000).toISOString();
  updated.universe.find((q) => q.ticker === "AAPL").price = 123.45;
  let fetches = 0;
  await page.route("**/data.json", (route) => {
    fetches++;
    if (fetches > 2) return route.fulfill({ status: 503, body: "Offline" });
    return route.fulfill({ json: fetches === 1 ? data : updated });
  });
  await page.goto("/");
  const input = page.getByRole("textbox", { name: "Watchlist-Ticker" });
  await input.fill("ungültig!");
  await input.press("Enter");
  await expect(page.locator("#watchFeedback")).toContainText("gültiges Kürzel");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("AAPL");
  await input.press("Enter");
  await expect(page.locator("#watchFeedback")).toHaveText("AAPL hinzugefügt.");
  const price = page.locator('#watchTable tr[data-sym="AAPL"] td').nth(1);
  await page.locator("#refreshAllBtn").click();
  await expect(price).toHaveText("123,45");
  await expect(page.locator("#refreshFeedback")).toContainText("Neuer Datenstand");
  await page.locator("#watchRefreshBtn").click();
  await expect(page.locator("#watchFeedback")).toContainText("Der letzte Datenstand bleibt sichtbar");
  await expect(price).toHaveText("123,45");
  await expect(page.locator("#regime .snapshot-badge")).toHaveCount(1);
  expect(fetches).toBe(3);
});

test("Offline bleibt der zuletzt gespeicherte Datenstand mit Hinweis sichtbar", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, serviceWorkers: "allow" });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      sessionStorage.setItem("pulse_gate_ok", "1");
      localStorage.setItem("pulse_watch", '["AAPL"]');
    });
    await page.goto("/");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("OFFLINE · Letzter gespeicherter Stand");
    const aapl = page.locator('#watchTable tr[data-sym="AAPL"]');
    await expect(aapl.locator(".watch-source")).toHaveText("Datenstand");
    await expect(aapl.locator("td").nth(1)).not.toHaveText("—");
  } finally { await context.close(); }
});

test("Zwei Stops: Stückrundung hält das Budget ein und fehlende Stops blockieren", async ({ page }) => {
  await page.goto("/");
  await page.locator("#stopTwo").click();
  for (const [id, value] of Object.entries({ calcEntry: "100", calcStop: "98", calcStop2: "90", calcStop1Pct: "50", calcRisk: "6" })) {
    await page.locator("#" + id).fill(value);
  }
  await expect(page.locator("#calcShares")).toHaveText("0");
  await expect(page.locator("#calcWarn")).toContainText("Risikobudget reicht nicht");
  await page.locator("#calcRisk").fill("10");
  await expect(page.locator("#calcShares")).toHaveText("1");
  await expect(page.locator("#calcMaxLoss")).toHaveText("$10");
  await expect(page.locator("#stopPlanTable tbody tr").first()).toContainText("0%");
  await page.locator("#calcStop").fill("");
  await expect(page.locator("#calcShares")).toHaveText("—");
  await expect(page.locator("#calcWarn")).toContainText("Stop 1 fehlt");
});

test("Der Chat antwortet aus dem Datenstand und sonst aus Wikipedia", async ({ page }) => {
  let chatFiles = 0;
  let summaries = 0;
  page.on("request", (request) => { if (request.url().includes("chat.js")) chatFiles += 1; });
  page.on("pageerror", (error) => { throw error; });
  await page.route(/https:\/\/de\.wikipedia\.org\/w\/api\.php.*/, (route) => {
    const search = new URL(route.request().url()).searchParams.get("search") || "";
    const titles = search.includes("quantumwidget") || search.includes("keinthema") ? [] : ["Aktie"];
    return route.fulfill({ json: [search, titles, [], titles.map(() => "https://de.wikipedia.org/wiki/Aktie")] });
  });
  await page.route(/https:\/\/en\.wikipedia\.org\/w\/api\.php.*/, (route) => {
    const search = new URL(route.request().url()).searchParams.get("search") || "";
    const titles = search.includes("keinthema") ? [] : ["Quantum widget"];
    return route.fulfill({ json: [search, titles, [], titles.map(() => "https://en.wikipedia.org/wiki/Quantum_widget")] });
  });
  await page.route(/https:\/\/de\.wikipedia\.org\/api\/rest_v1\/page\/summary\/.*/, (route) => {
    summaries += 1;
    return route.fulfill({ json: { type: "standard", title: "Aktie", extract: "Eine Aktie ist ein Anteil. <img src=x onerror=alert(1)>", content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/Aktie" } } } });
  });
  await page.route(/https:\/\/en\.wikipedia\.org\/api\/rest_v1\/page\/summary\/.*/, (route) => route.fulfill({
    json: { type: "standard", title: "Quantum widget", extract: "A quantum widget is a test article.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Quantum_widget" } } },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const open = page.locator("#chatOpen");
  await expect(open).toBeEnabled();
  expect(chatFiles).toBe(0);
  await open.click();
  await expect.poll(() => chatFiles).toBe(1);
  await expect(page.locator("#chatLog .chat-msg.bot").first()).toContainText("Keine Anlageberatung");
  const ask = async (question, expected) => {
    const before = await page.locator("#chatLog .chat-msg.bot").count();
    await page.locator("#chatInput").fill(question);
    await page.locator("#chatForm button[type=submit]").click();
    const answer = page.locator("#chatLog .chat-msg.bot").nth(before);
    await expect(answer).toContainText(expected);
    return answer;
  };
  await ask("Hat MRNA eine Kaufzone?", "einstiegsnah");
  expect(summaries).toBe(0);
  const regime = await page.evaluate(async () => (await (await fetch("data.json")).json()).regime.state);
  await ask("Wie ist das Regime?", regime);
  const wiki = await ask("Was ist eine Aktie?", "Eine Aktie ist ein Anteil.");
  await expect(wiki).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.locator("#chatLog img")).toHaveCount(0);
  await expect(wiki.locator("a")).toHaveAttribute("href", "https://de.wikipedia.org/wiki/Aktie");
  expect(summaries).toBe(1);
  await ask("Was ist eine Aktie?", "Eine Aktie ist ein Anteil.");
  expect(summaries).toBe(1);
  await ask("Was ist QuantumWidget?", "A quantum widget is a test article.");
  await ask("Was ist KeinThema?", "keinen passenden Artikel");
  await ask("Was ist Apple?", "Eine Aktie ist ein Anteil.");
  expect(summaries).toBe(2);
  const fit = await page.evaluate(() => {
    const panel = document.querySelector("#chatPanel").getBoundingClientRect();
    const button = document.querySelector("#chatOpen").getBoundingClientRect();
    const vv = window.visualViewport;
    const panelInside = panel.left >= vv.offsetLeft - 1 && panel.right <= vv.offsetLeft + vv.width + 1 && panel.top >= vv.offsetTop - 1 && panel.bottom <= vv.offsetTop + vv.height + 1;
    return panelInside && button.height >= 44 && document.documentElement.scrollWidth <= 390;
  });
  expect(fit).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  const current = page.locator("#jumpNav a[aria-current='true']");
  await expect(current.locator("b")).toHaveText(/\d{2}/);
  await expect(current.locator("span")).not.toHaveText("");
  const wide = await page.evaluate(() => {
    const panel = document.querySelector("#chatPanel").getBoundingClientRect();
    return panel.width <= 400 && panel.right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= 1280;
  });
  expect(wide).toBe(true);
  expect(chatFiles).toBe(1);
});
