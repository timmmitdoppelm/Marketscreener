import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(api\.coingecko\.com|api\.alternative\.me|query1\.finance\.yahoo\.com|s\.tradingview\.com)\//, (route) => route.abort());
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace(" upgrade-insecure-requests", "");
    await route.fulfill({ response, body });
  });
});

test("Das Tor blockiert die Seite ohne Freigabe", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("#authGate")).toBeVisible();
  await expect(page.locator("#appShell")).toHaveClass(/auth-locked/);
  await page.locator("#authBtn").click();
  await expect(page.locator("#authErr")).toContainText("Passwort");
  await expect(page.locator("#appShell")).toHaveClass(/auth-locked/);
  expect(errors).toEqual([]);
});

test("Alle Bereiche lassen sich bedienen", async ({ page }, testInfo) => {
  const phone = testInfo.project.name !== "desktop";
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => { try { sessionStorage.setItem("pulse_gate_ok", "1"); } catch (_) {} });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.goto("/");
  await expect(page.locator("#authGate")).toBeHidden();
  await expect(page.locator("#execRegimeValue")).not.toHaveText("—", { timeout: 15000 });
  await expect(page.locator("#tableUS tbody tr")).not.toHaveCount(0);
  await expect(page.getByText("Kassa-Schluss 16:00 ET")).toBeVisible();
  await expect(page.getByText("bei Öl bleibt 1W in der Rollwoche leer")).toBeVisible();
  await expect(page.locator("#tableUS")).toContainText("Nasdaq 100");
  await expect(page.locator("#tableUS")).toContainText("Kontrakt");
  await expect(page.locator("#tableCmdty")).toContainText("fortlaufend");
  await expect(page.locator("#regimeScore")).not.toHaveText("—");
  await expect(page.locator("#healthScore")).not.toHaveText("—");
  await expect(page.locator("#narrativesTable tbody tr").first()).toBeVisible();
  await expect(page.locator("#opportunitiesTable tbody tr").first()).toBeVisible();
  await expect(page.locator("#screenerTable tbody tr").first()).toBeVisible();
  await expect(page.locator("#sessionState")).not.toHaveText("—");
  expect(await fits(page)).toBe(true);
    await expect(page.locator("#ovSma50")).not.toHaveText("—");
    await expect(page.locator("#ovQqqWeek")).not.toHaveText("—");
    await expect(page.locator("#ovSpyWeek")).not.toHaveText("—");
    await expect(page.locator("#ovRsp")).not.toHaveText("—");
    await expect(page.locator("#ovBreadthTable")).toContainText("EMA21");
    await expect(page.locator("#ovBreadthTable")).toContainText("Universum-McClellan");
    await expect(page.locator("#ovMcoNote")).toContainText("nicht der NYSE-McClellan");
    await expect(page.locator("#ovLegSma200")).not.toHaveText("");
  await expect(page.locator("#ovLeaders")).toContainText("RS-Score");
  await expect(page.locator("#ovLeaders")).toContainText("Handelstag");
  await expect(page.locator("#ovQqqCaption")).toContainText("Sitzungen");
  await expect(page.locator("#ovQqqPrice")).toContainText("QQQ");
  await expect(page.locator(".ov-split").first()).toBeVisible();
  await expect(page.locator("#ovLeaders tbody tr").first()).toBeVisible();
  await expect(page.locator("#ovCatchup tbody tr").first()).toBeVisible();
  await expect.poll(() => page.locator("#qqqChart").evaluate((c) => c.width)).toBeGreaterThan(40);
  await expect.poll(() => page.locator("#breadthChart").evaluate((c) => c.width)).toBeGreaterThan(40);
  await expect.poll(() => page.locator("#impulseChart").evaluate((c) => c.width)).toBeGreaterThan(40);
  const sessions = () => page.locator("#ovQqqCaption").innerText().then((text) => Number((text.match(/(\d+)\s+Sitzungen/) || [])[1]));
  const ink = (id) => page.locator(id).evaluate((canvas) => {
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let i = 0; i < data.length; i += 16) if (data[i + 3] > 40 && (data[i] > 30 || data[i + 1] > 30 || data[i + 2] > 30)) n++;
    return n;
  });
  const year = await sessions();
  expect(year).toBeGreaterThan(200);
  await expect.poll(() => ink("#qqqChart")).toBeGreaterThan(80);
  await expect.poll(() => ink("#breadthChart")).toBeGreaterThan(40);
  await expect.poll(() => ink("#impulseChart")).toBeGreaterThan(20);
  for (const range of ["1M", "3M", "6M", "YTD"]) {
    await page.locator(`#qqqRanges [data-qqq-range='${range}']`).click();
    await expect(page.locator(`#qqqRanges [data-qqq-range='${range}']`)).toHaveClass(/active/);
    await expect.poll(() => ink("#qqqChart")).toBeGreaterThan(40);
  }
  const month = await (async () => {
    await page.locator("#qqqRanges [data-qqq-range='1M']").click();
    return sessions();
  })();
  const quarter = await (async () => {
    await page.locator("#qqqRanges [data-qqq-range='3M']").click();
    return sessions();
  })();
  const half = await (async () => {
    await page.locator("#qqqRanges [data-qqq-range='6M']").click();
    return sessions();
  })();
  expect(month).toBeGreaterThan(12);
  expect(month).toBeLessThan(quarter);
  expect(quarter).toBeLessThan(half);
  expect(half).toBeLessThan(year);
  await expect(page.locator("#ovLegEma10")).toHaveText(/\d+,\d{2}/);
  await expect(page.locator("#ovLegSma200")).toHaveText(/\d+,\d{2}/);
  await page.locator("#qqqRanges [data-qqq-range='1Y']").click();
  await expect(page.locator("#qqqRanges [data-qqq-range='1Y']")).toHaveClass(/active/);
  await expect.poll(sessions).toBe(year);
  if ((page.viewportSize()?.width || 0) > 1000) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    const narrow = await page.locator("#qqqChart").evaluate((c) => c.getBoundingClientRect().width);
    expect(narrow).toBeGreaterThan(240);
    expect(narrow).toBeLessThan(390);
    expect(await fits(page)).toBe(true);
    await expect.poll(() => ink("#qqqChart")).toBeGreaterThan(40);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
  }
  expect(await fits(page)).toBe(true);

  for (const id of ["makro", "krypto", "regime", "health", "narratives", "opportunities", "screener", "calculator", "tools", "martin", "qulla", "gcr", "journal"]) {
    await page.locator(`#jumpNav a[href="#${id}"]`).click();
    await expect.poll(() => page.evaluate(() => document.querySelector("#jumpNav a[aria-current='true']")?.getAttribute("href"))).toBe("#" + id);
    const visible = await page.locator(`#jumpNav a[href="#${id}"]`).evaluate((el) => {
      const bar = document.querySelector("#jumpBar").getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const name = el.querySelector("span").getBoundingClientRect();
      return box.top >= bar.top - 1 && box.bottom <= bar.bottom + 2 && box.left >= -1 && box.right <= window.innerWidth + 1 && name.width > 8;
    });
    expect(visible, id).toBe(true);
  }
  await page.locator('#jumpNav a[href="#health"]').click();
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollBy(0, -28));
  await expect.poll(() => page.evaluate(() => document.querySelector("#jumpNav a[aria-current='true']")?.getAttribute("href"))).toBe("#health");
  await page.locator('#jumpNav a[href="#regime"]').click();
  await page.locator('#jumpNav a[href="#health"]').click();
  const historyDepth = await page.evaluate(() => history.length);
  await page.locator('#jumpNav a[href="#health"]').click();
  expect(await page.evaluate(() => history.length)).toBe(historyDepth);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => document.querySelector("#jumpNav a[aria-current='true']")?.getAttribute("href"))).toBe("#regime");
  await expect.poll(() => page.evaluate(() => {
    const bar = document.querySelector("#jumpBar").getBoundingClientRect().bottom;
    const top = document.getElementById("regime").getBoundingClientRect().top;
    return top >= bar - 1 && top <= bar + 24;
  })).toBe(true);
  await page.evaluate(() => { location.hash = "screener"; });
  await expect.poll(() => page.evaluate(() => document.querySelector("#jumpNav a[aria-current='true']")?.getAttribute("href"))).toBe("#screener");
  await expect.poll(() => page.evaluate(() => {
    const bar = document.querySelector("#jumpBar").getBoundingClientRect().bottom;
    const top = document.getElementById("screener").getBoundingClientRect().top;
    return top >= bar - 1 && top <= bar + 24;
  })).toBe(true);

  await page.locator("#narrRanking [data-mode='thrust']").click();
  await expect(page.locator("#narrRanking [data-mode='thrust']")).toHaveClass(/active/);
  await page.locator("#narrRanking [data-mode='strength']").click();
  const oppAll = await page.locator("#opportunitiesTable tbody tr").count();
  await page.locator("#oppFilters [data-filter='leaders']").click();
  await expect(page.locator("#oppFilters [data-filter='leaders']")).toHaveClass(/active/);
  expect(await page.locator("#opportunitiesTable tbody tr").count()).toBeLessThanOrEqual(oppAll);
  await page.locator("#oppFilters [data-filter='laggards']").click();
  await expect(page.locator("#opportunitiesTable")).toContainText("Laggard");
  await expect(page.locator("#macroTiles .tile").first()).toBeVisible();
  await expect(page.locator("#cryptoBriefSummary")).toContainText("Keine Anlageberatung");
  await expect(page.locator("#cryptoOnchainSummary")).toContainText("MVRV");
  await expect(page.locator("#cryptoOnchainTiles .tile").first()).toBeVisible();
  await expect(page.locator("#cryptoNews article").first()).toBeVisible();
  await expect(page.locator("#cryptoAssets .crypto-asset")).toHaveCount(12);
  await expect(page.locator("#cryptoScanTable tbody tr")).toHaveCount(40);
  await expect(page.locator("details.play-long")).toHaveCount(0);
  await expect(page.locator("#regimeMixHint")).toContainText("3 gleichen Tagen");
  await page.locator("#screenerTable [data-detail]").first().click();
  await expect(page.locator("#tickerDetail")).toBeVisible();
  await expect(page.locator("#tickerDetailBody")).toContainText("EMA9");
  await expect(page.locator("#tickerDetailBody")).toContainText("Marktkapitalisierung");
  expect(await fits(page)).toBe(true);

  await page.locator("[data-scr-tab='momentum']").click();
  await expect(page.locator("#scrPanelMomentum")).toBeVisible();
  await expect(page.locator(".momentum-map-svg")).toBeVisible();
  await page.locator("[data-map-filter='rising']").click();
  await expect(page.locator(".map-point").first()).toBeVisible();
  const risingId = await page.locator(".map-point").first().getAttribute("data-map-id");
  await page.locator(`[data-map-id='${risingId}']`).evaluate((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await expect(page.locator("#momMapTip")).toContainText(`(${risingId})`);
  await page.locator("#momMapTrails").setChecked(false);
  await expect(page.locator(".map-trail")).toHaveCount(0);
  await page.locator("#momLukeBtn").click();
  await expect(page.locator("#momDv")).toHaveValue("300");
  await expect(page.locator("#momAvgVol")).toHaveValue("500000");
  await page.locator("#momQullaBtn").click();
  await expect(page.locator("#momAdr20")).toHaveValue("4");
  await expect(page.locator("#momStack")).toBeChecked();
  await page.locator("#momLukPullbackBtn").click();
  await expect(page.locator("#momAdr20")).toHaveValue("5");
  await expect(page.locator("#momDv")).toHaveValue("300");
  await expect(page.locator("#momAvgVol")).toHaveValue("500000");
  await expect(page.locator("#momStack")).not.toBeChecked();
  await expect(page.locator("#screenerTable")).toContainText("ADR 20T");
  await page.locator("#qqScanOpen").click();
  await expect(page.locator("#scrPanelMomentum")).toBeVisible();
  await page.locator("#momPresetBtn").click();
  await expect(page.locator("#momPerf")).toHaveValue("10");
  await expect(page.locator("#momAdr20")).toHaveValue("");
  await expect(page.locator("#momStack")).not.toBeChecked();
  expect(await fits(page)).toBe(true);

  await page.locator("[data-scr-tab='correction']").click();
  await page.locator("#corrSteps [data-step='3']").click();
  await expect(page.locator("#corrStepBody")).not.toBeEmpty();
  await page.locator("#corrPresetBtn").click();
  await expect(page.locator(".toast").last()).toContainText("Preset");

  await page.locator("[data-scr-tab='episodic']").click();
  await expect(page.locator("#epTable")).toBeVisible();
  await expect(page.locator("#epBacktest")).not.toHaveText("");
  await page.locator("[data-scr-tab='strength']").click();
  await page.locator("#copyTightBtn").click();
  await expect(page.locator(".toast").last()).toContainText("Kopiert");

  await page.locator("#calcEntry").fill("100");
  await page.locator("#calcStop").fill("95");
  await page.locator("#calcRisk").fill("100");
  await page.locator("#calcAccount").fill("10000");
  await expect(page.locator("#calcShares")).toHaveText("20");
  await page.locator("#dirShort").click();
  await expect(page.locator("#calcWarn")).toContainText("Stop");
  await page.locator("#dirLong").click();
  await page.locator("#stopTwo").click();
  await page.locator("#calcStop2").fill("90");
  await page.locator("#calcRisk").fill("100");
  await expect(page.locator("#calcShares")).not.toHaveText("—");
  await page.locator("#stopSingle").click();

  await page.locator("#watchInput").fill("MSFT");
  await page.locator("#watchAddBtn").click();
  await expect(page.locator("#watchTable")).toContainText("MSFT");
  await page.locator("#expWinrate").fill("50");
  await expect(page.locator("#expResult")).toBeVisible();

  await page.locator(".ml-check").first().click();
  await expect(page.locator(".ml-check").first()).toBeChecked();
  await page.reload();
  await expect(page.locator(".ml-check").first()).toBeChecked();

  await page.locator("#jnTicker").fill("NVDA");
  await page.locator("#jnEntry").fill("100");
  await page.locator("#jnStop").fill("90");
  await page.locator("#jnQty").fill("5");
  await page.locator("#jnExit").fill("120");
  await page.locator("#jnExitDate").fill("2026-12-29");
  await page.locator("#jnFees").fill("2");
  await page.locator("#jnPartialQty").fill("2");
  await page.locator("#jnPartialPx").fill("110");
  await page.locator("#jnSave").click();
  await expect(page.locator("#jnTable")).toContainText("NVDA");
  await expect(page.locator("#jnTable")).toContainText("2026-12-29");
  await expect(page.locator("#jnTable")).toContainText("+1,56R");
  await expect(page.locator("#jnTrades")).not.toHaveText("—");

  await page.locator("#chatOpen").click();
  await expect(page.locator("#chatPanel")).toBeVisible();
  await expect(page.locator("#chatLog")).toContainText("Keine Anlageberatung");
  const chatFits = await page.locator("#chatPanel").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const vv = window.visualViewport;
    return box.height > 120 && box.left >= vv.offsetLeft - 1 && box.right <= vv.offsetLeft + vv.width + 1 && box.top >= -1 && box.bottom <= vv.offsetTop + vv.height + 1;
  });
  expect(chatFits).toBe(true);
  await page.locator("#chatInput").fill("Hat MSFT eine Kaufzone?");
  await page.locator("#chatForm button[type=submit]").click();
  await expect(page.locator("#chatLog")).toContainText("Datenstand");
  await page.locator("#chatClose").click();
  await expect(page.locator("#chatPanel")).toBeHidden();

  if (phone) {
    const targets = await page.locator("#chatOpen, #watchAddBtn, #jnSave, [data-scr-tab='momentum'], #authBtn").evaluateAll((els) => els.filter((el) => el.id !== "authBtn").map((el) => ({ id: el.id || el.getAttribute("data-scr-tab"), h: el.getBoundingClientRect().height })));
    for (const target of targets) expect(target.h, target.id).toBeGreaterThanOrEqual(44);
    const fonts = await page.locator("input:not([type=checkbox]):not([type=file]), select").evaluateAll((els) => els.map((el) => ({ id: el.id || el.getAttribute("aria-label") || el.type, size: Number.parseFloat(getComputedStyle(el).fontSize) })));
    for (const field of fonts) expect(field.size, field.id).toBeGreaterThanOrEqual(16);
    await page.setViewportSize({ width: page.viewportSize().height, height: page.viewportSize().width });
    expect(await fits(page)).toBe(true);
    await expect(page.locator("#jumpNav a[aria-current='true'] span")).toBeVisible();
  }

  await page.locator("details.legal summary").first().click();
  await expect(page.locator("details.legal").first()).toHaveJSProperty("open", true);
  expect(errors).toEqual([]);
});

test("Der Update-Hinweis bleibt stehen", async ({ page }) => {
  await page.addInitScript(() => { try { sessionStorage.setItem("pulse_gate_ok", "1"); } catch (_) {} });
  await page.goto("/");
  await expect(page.locator("#authGate")).toBeHidden();
  await page.evaluate(() => {
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "pulse-update" } }));
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "pulse-update" } }));
  });
  const bar = page.locator("#updateReady");
  await expect(bar).toHaveCount(1);
  await expect(bar).toContainText("Neue Version liegt bereit.");
  const button = bar.getByRole("button", { name: "Neu laden" });
  await expect(button).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  await button.click();
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator("#updateReady")).toHaveCount(0);
});

async function fits(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= Math.ceil(window.visualViewport?.width || window.innerWidth) + 1);
}
