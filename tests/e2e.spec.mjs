// Chromium: npm install && npx playwright install chromium && npm run test:e2e
import { readFileSync } from "node:fs";
import { test, expect, devices } from "@playwright/test";

test.use({ serviceWorkers: "block", hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(api\.coingecko\.com|api\.alternative\.me|query1\.finance\.yahoo\.com|s\.tradingview\.com)\//, (route) => route.abort());
  await page.addInitScript(() => { try { sessionStorage.setItem("pulse_gate_ok", "1"); } catch (_) {} });
});

test("Im fremden Rahmen startet das Dashboard nicht", async ({ page }) => {
  await page.setContent('<iframe title="Rahmen" src="http://127.0.0.1:4178/"></iframe>');
  const framed = page.frameLocator("iframe");
  await expect(framed.locator("#frameBlock")).toContainText("fremden Rahmen");
  await expect(framed.locator("#authGate")).toHaveCount(0);
  await expect(framed.locator("#appShell")).toHaveCount(0);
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
  const frame = page.locator("#mlTvChart iframe");
  const src = await frame.getAttribute("src");
  expect(src).toContain("https://s.tradingview.com/widgetembed/?");
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts allow-same-origin allow-popups");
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
      try {
        sessionStorage.setItem("pulse_gate_ok", "1");
        localStorage.setItem("pulse_watch", '["AAPL"]');
      } catch (_) {}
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

test("Der Chat trennt Datenstand und Internet", async ({ page }) => {
  let chatFiles = 0;
  let modelCalls = 0;
  page.on("request", (request) => {
    if (request.url().includes("chat.js")) chatFiles += 1;
    if (/wikipedia\.org/.test(request.url())) throw new Error("Wikipedia wurde aufgerufen");
  });
  page.on("pageerror", (error) => { throw error; });
  await page.route("https://generativelanguage.googleapis.com/**", (route) => {
    modelCalls += 1;
    if (route.request().headers()["x-goog-api-key"] !== "AIzaTestKey0123456789abcd") throw new Error("Key fehlt");
    return route.fulfill({ json: { candidates: [{ content: { parts: [{ text: "Im Web gibt es dazu einen Hinweis. <img src=x onerror=alert(1)>" }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://example.com/markt", title: "Marktbericht" } }] } }] } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const open = page.locator("#chatOpen");
  await expect(open).toBeEnabled();
  expect(chatFiles).toBe(0);
  await open.click();
  await expect.poll(() => chatFiles).toBe(1);
  await expect(page.locator("#chatLog .chat-msg.bot").first()).toContainText("Keine Anlageberatung");
  const ticker = await page.locator("#screenerTable tbody tr").evaluateAll((rows) => {
    const num = (value) => Number(String(value).replace("%", "").replace(/\./g, "").replace(",", ".").replace("+", "").replace("−", "-"));
    for (const row of rows) {
      const cells = [...row.children].map((cell) => cell.textContent.trim());
      if (cells.length < 5) continue;
      if (num(cells[3]) <= 5 && Math.abs(num(cells[4])) <= 3) return cells[0];
    }
    return "";
  });
  expect(ticker).toMatch(/^[A-Z0-9][A-Z0-9.-]{0,11}$/);
  const ask = async (question) => {
    const before = await page.locator("#chatLog .chat-msg.bot").count();
    await page.locator("#chatInput").fill(question);
    await page.locator("#chatForm button[type=submit]").click();
    await expect(page.locator("#chatLog .chat-msg.bot")).toHaveCount(before + 2);
    return {
      data: page.locator("#chatLog .chat-msg.bot").nth(before),
      web: page.locator("#chatLog .chat-msg.bot").nth(before + 1),
    };
  };
  const offline = await ask("Hat " + ticker + " eine Kaufzone?");
  await expect(offline.data).toContainText("einstiegsnah");
  await expect(offline.data).toContainText("02 Regime");
  await expect(offline.data).toContainText("06 Screener");
  await expect(offline.web).toContainText("Gemini-Key");
  expect(modelCalls).toBe(0);
  await page.evaluate(() => localStorage.setItem("pulse_gemini", "AIzaTestKey0123456789abcd"));
  const online = await ask("Hat " + ticker + " eine Kaufzone?");
  await expect(online.data).toContainText("06 Screener");
  await expect(online.web).toContainText("Im Web gibt es dazu einen Hinweis.");
  await expect(online.web).toContainText("<img src=x onerror=alert(1)>");
  await expect(online.web).toContainText("Quelle: Internet");
  await expect(online.web.locator("a")).toHaveAttribute("href", "https://example.com/markt");
  await expect(page.locator("#chatLog img")).toHaveCount(0);
  expect(modelCalls).toBe(1);
  await ask("Hat " + ticker + " eine Kaufzone?");
  expect(modelCalls).toBe(1);
  const coin = await ask("Hat Bitcoin eine Kaufzone?");
  await expect(coin.data).toContainText("keinen passenden Titel");
  await expect(coin.data).toContainText("Quelle: Datenstand 06 Screener");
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

test("Die Momentum-Map zeigt 1M gegen 3M", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dataReady = page.waitForResponse((r) => r.url().includes("/data.json") && r.ok());
  await page.goto("/#screener");
  await dataReady;
  await page.locator("[data-scr-tab='momentum']").click();
  const panel = page.locator("#scrPanelMomentum");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".momentum-map-svg")).toBeVisible();
  await expect(panel).toContainText("1M vs. SPY");
  await expect(panel).toContainText("3M vs. SPY");
  await expect(panel.locator("[data-map-filter='all']")).toBeVisible();
  await expect(panel.locator("#momMapTrails")).toBeChecked();
  await expect(panel.locator("[data-map-id='HACK']")).toHaveCount(1);
  await expect(panel.locator("[data-map-id='SOXX']")).toHaveCount(1);
  const narrow = await page.evaluate(() => document.documentElement.scrollWidth <= 390);
  expect(narrow).toBe(true);
  const rising = JSON.parse(readFileSync(new URL("../data.json", import.meta.url), "utf8")).momentumMap.points.filter((point) => point.direction === "rising");
  const risingPoint = rising.find((point) => point.symbol === "SOXX") || rising[0];
  await panel.locator("[data-map-filter='rising']").click();
  await expect(panel.locator(".map-point")).toHaveCount(rising.length);
  await panel.locator(`[data-map-id='${risingPoint.symbol}']`).evaluate((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await expect(panel.locator("#momMapTip")).toContainText(risingPoint.name);
  await expect(panel.locator(`[data-map-id='${risingPoint.symbol}']`)).toHaveClass(/selected/);
  await page.setViewportSize({ width: 1280, height: 900 });
  await panel.locator(".map-plot").screenshot({ path: "test-results/mom-map.png" });
  await expect(panel.locator(".momentum-map-svg")).toBeVisible();
});

test("Der Episodic-Pivot-Tab zeigt Gap, Stops und den Backtest", async ({ page }) => {
  await page.goto("/#screener");
  await page.locator("[data-scr-tab='episodic']").click();
  await expect(page.locator("#scrPanelEpisodic")).toBeVisible();
  await expect(page.locator("#scrPanelEpisodic")).toContainText("Kurslücke");
  await expect(page.locator("#epTable")).toContainText(/Ticker|Kurslücke/);
  await expect(page.locator("#qqEpOpen")).toHaveCount(1);
});
