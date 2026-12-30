// Erzeugt data.json (Node 20+, keine Dependencies). Lokal: node scripts/build-data.mjs
// Test ohne Netz: MOCK=1 OUT=/tmp/data.json node scripts/build-data.mjs
import fs from "node:fs";
import { validate } from "./schema.mjs";
import { nyYmd, cashSessionClosed, earlyCloseYmd, nyseHolidays, expectedLastNyseSession } from "./market-session.mjs";
import { INDEX_PROXY, applyIndexProxy, completeExpectedSession, lastBarDate, recoverStaleDaily, seriesStale, twelveClosePlausible } from "./quote-freshness.mjs";
import { fetchYahooChart, logYahooDividendOnce } from "./yahoo-chart.mjs";
import { buildQuoteGroup } from "./quote-group.mjs";
import { scanEpisodic } from "./episodic.mjs";
import { ema, sma, atr14, ret, rankRs, coveredPct, meanFinite as avg } from "./indicators.mjs";
import { DEFAULT_THEMES, themeFor } from "./themes.mjs";
import { loadConstituents } from "./constituents.mjs";
import { setupFields } from "./setups.mjs";
import { loadFundamentals } from "./fundamentals.mjs";
import { loadCryptoScan } from "./crypto-scan.mjs";
import { loadMacro } from "./macro.mjs";
import { buildMomentumMap } from "./momentum-map.mjs";
import { FUTURES, appendSessionClose, cashSessionClose, closeOnDate, dropsOpenCashBar, futureQuoteReturns, monthlySymbols, quarterlySymbols, rollInWindow, selectContract } from "./quote-returns.mjs";
import { buildTape } from "./tape.mjs";
const OUT = process.env.OUT || "data.json", MOCK = process.env.MOCK === "1", METHOD = 3;
const FETCH_MS = 15000;
function pull(url, headers) {
  return fetch(url, { signal: AbortSignal.timeout(FETCH_MS), ...(headers ? { headers } : {}) });
}
// Optional: config.json im Repo-Root überschreibt { themes, mega, thresholds } (siehe config.example.json)
const CFG = fs.existsSync("config.json") ? JSON.parse(fs.readFileSync("config.json", "utf8")) : {};
const T = { avgVol: 5e5, dvLeader: 3e8, dvOther: 5e7, vol1w: 3.5, extAtr: 6, leaderRs: 70, screenRs: 60, ...(CFG.thresholds || {}) };
const THEMES = CFG.themes || DEFAULT_THEMES;
// Themen-ETFs für Breadth/Regime (konfigurierbar)
const DEFAULT_ETF_THEMES = {
  "Halbleiter": "SOXX", "Software": "IGV", "Cloud / Internet": "FDN", "Cybersecurity": "HACK",
  "KI / Robotics": "BOTZ", "Biotech": "IBB", "Fintech": "FINX", "Clean Energy": "ICLN",
  "Nuclear": "NLR", "Defense": "ITA", "Retail": "XRT", "Regional Banks": "KRE",
  "Gold Miners": "GDX", "Broad Tech": "XLK", "China Tech": "CQQQ"
};
const ETF_THEMES = CFG.etfThemes || DEFAULT_ETF_THEMES;
const REGIME_ETFS = CFG.regimeEtfs || ["SPY", "QQQ", "IWM", "DIA", "XLF", "XLE", "XLV", "XLI", "XLY", "XLP", "SOXX"];

// Die 10 größten US-Titel nach Marktkapitalisierung (FTSE Russell, Rank-Day 30.10.2026) – bei Bedarf anpassen
const MEGA = CFG.mega || ["AAPL","NVDA","MSFT","GOOGL","AMZN","SPCX","TSLA","META","AVGO","LLY"];
const QUOTES = {
  us: [["^GSPC","S&P 500"],["^IXIC","Nasdaq Composite"],["^NDX","Nasdaq 100"],["^DJI","Dow Jones"],["^RUT","Russell 2000"],["QQQ","QQQ"],["ES=F","ES Future"],["NQ=F","NQ Future"]],
  global: [["^GDAXI","DAX 40"],["^FCHI","CAC 40"],["^FTSE","FTSE 100"],["^N225","Nikkei 225"],["^HSI","Hang Seng"]],
  cmdty: [["GC=F","Gold"],["SI=F","Silber"],["CL=F","WTI Crude"],["EURUSD=X","EUR/USD"],["^VIX","VIX"]]
};
let fails = 0; // fehlgeschlagene Abrufe (nach Yahoo + optional Twelve Data) → meta.partial
let quoteExtra = 0, quoteMiss = 0, quoteFallback = 0, quoteRoll = 0, sectionFallback = 0;
const fallbackSymbols = new Set(), rollSymbols = new Set();
function noteFallback(symbol) { quoteFallback += 1; if (symbol) fallbackSymbols.add(symbol); }
function noteRoll(symbol) { quoteRoll += 1; if (symbol) rollSymbols.add(symbol); }
const sectionKept = [];
function keepSection(name, produce, previous) {
  try {
    const value = produce();
    if (value == null) throw new Error("leer");
    return value;
  } catch (err) {
    sectionFallback += 1;
    sectionKept.push(name);
    console.warn(`${name}: Abschnitt fehlgeschlagen (${err && err.message ? err.message : err}), behalte den letzten Stand`);
    return previous ?? null;
  }
}
let srcYahoo = 0, srcTwelve = 0;
const TD_KEY = process.env.TWELVE_DATA_KEY || "";
if (!MOCK) console.log(`TWELVE_DATA_KEY gesetzt: ${TD_KEY ? "ja" : "nein"}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Yahoo-Symbole → Twelve Data. ES kam als NYSE-Aktie um 70, NQ war ungültig, Silber und WTI erst ab Grow.
const TD_MAP = {
  "EURUSD=X": "EUR/USD", "GC=F": "XAU/USD", "QQQ": "QQQ"
};
// Wiederholung und Stundenkerze für die Future-Indizes, die übrigen Indizes und die Twelve-Symbole.
const INDEX_SYMBOLS = ["^GSPC", "^IXIC", "^NDX", "^DJI", "^RUT", "^GDAXI", "^FCHI", "^FTSE", "^N225", "^HSI", "^VIX"];
const SESSION_RECOVERY = new Set([...Object.values(FUTURES), ...INDEX_SYMBOLS, ...Object.keys(TD_MAP)]);
function tdSymbol(sym) {
  if (TD_MAP[sym]) return TD_MAP[sym];
  // reine Ticker ohne Yahoo-Sonderzeichen
  if (/^[A-Z][A-Z0-9.-]{0,9}$/.test(sym)) return sym;
  return null;
}

const yahooCache = new Map();
async function candlesYahoo(sym, range = "5y", interval = "1d") {
  const key = `${sym}|${range}|${interval}`;
  if (!yahooCache.has(key)) yahooCache.set(key, requestYahoo(sym, range, interval));
  return yahooCache.get(key);
}
async function requestYahooOnce(sym, range = "5y", interval = "1d") {
  const min = interval === "1d" ? 30 : 8;
  for (let t = 0; t < 3; t++) {
    try {
      const parsed = await fetchYahooChart(sym, range, interval, pull);
      if (!parsed || parsed.rows.length < min) throw 0;
      if (!MOCK) logYahooDividendOnce(sym, parsed.dividends);
      return { rows: settleBars(parsed.rows, sym), name: parsed.name || sym, pending: parsed.pending, closeSrc: "daily" };
    } catch { await sleep(800 * (t + 1)); }
  }
  return null;
}
async function requestYahoo(sym, range = "5y", interval = "1d") {
  const pack = await requestYahooOnce(sym, range, interval);
  if (!pack || interval !== "1d" || !dropsOpenCashBar(sym) || !SESSION_RECOVERY.has(sym)) return pack;
  const expected = expectedLastNyseSession();
  const recovered = await recoverStaleDaily(pack, {
    expected,
    retry: () => requestYahooOnce(sym, range, interval),
    wait: (attempt) => sleep(2000 * (attempt + 1)),
  });
  return recovered.pack;
}

const twelveCache = new Map();
let twelveCalls = 0, twelveOk = 0;
const twelveWarned = new Set();
const twelvePlanBlocked = new Set();
function twelvePlanMessage(body) {
  return body && Number(body.code) === 404 && /available starting with/i.test(String(body.message || ""));
}
function warnTwelveOnce(key, message) {
  if (twelveWarned.has(key)) return;
  twelveWarned.add(key);
  console.warn(message);
}
function scrubTwelve(value) {
  let text = String(value ?? "");
  if (TD_KEY) {
    text = text.split(TD_KEY).join("***");
    text = text.split(encodeURIComponent(TD_KEY)).join("***");
  }
  return text.replace(/apikey=[^&\s"']+/gi, "apikey=***");
}
function logTwelveFailure(sym, http, body, extra) {
  const status = body && body.status != null ? scrubTwelve(body.status) : "";
  const code = body && body.code != null ? scrubTwelve(body.code) : "";
  const message = scrubTwelve((body && body.message) || extra || "");
  console.warn(`${sym}: Twelve Data HTTP ${http ?? "?"} status=${status} code=${code} message=${message}`);
}
function hourlyCloseAt(rows) {
  const ts = rows && rows.at(-1) && rows.at(-1).ts;
  return typeof ts === "number" ? new Date(ts * 1000).toISOString() : null;
}
async function candlesTwelve(sym, outputsize = 252) {
  const key = `${sym}|${outputsize}`;
  if (!twelveCache.has(key)) twelveCache.set(key, requestTwelve(sym, outputsize));
  return twelveCache.get(key);
}
async function requestTwelve(sym, outputsize = 252) {
  if (!TD_KEY) return null;
  if (twelvePlanBlocked.has(sym)) return null;
  const s = tdSymbol(sym);
  if (!s) return null;
  // Free: 8 credits/min – ein time_series-Call ≈ 1 Credit
  // NDX ohne Börse ist bei Twelve Data die Nordex-Aktie, nicht der Nasdaq 100.
  const exchange = sym === "^NDX" ? "&exchange=NASDAQ" : "";
  const u = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(s)}&interval=1day&outputsize=${outputsize}${exchange}&apikey=${encodeURIComponent(TD_KEY)}`;
  for (let t = 0; t < 2; t++) {
    twelveCalls += 1;
    let http = null, body = null, logged = false;
    try {
      const r = await pull(u);
      http = r.status;
      try { body = await r.json(); } catch { body = null; }
      const j = body;
      if (!j || !r.ok || j.status === "error" || !Array.isArray(j.values) || !j.values.length) {
        logTwelveFailure(sym, http, j, j ? "keine Kerzen" : "Antwort ist kein JSON");
        logged = true;
        if (twelvePlanMessage(j)) {
          twelvePlanBlocked.add(sym);
          return null;
        }
        throw new Error("twelve");
      }
      if (sym === "^NDX") {
        const exchangeName = j.meta && j.meta.exchange;
        if (!exchangeName) {
          warnTwelveOnce("ndx-missing", "^NDX: Twelve Data ohne Börse in der Antwort");
          logTwelveFailure(sym, http, j, "Börse fehlt");
          logged = true;
          throw new Error("twelve");
        }
        if (!/^nasdaq$/i.test(exchangeName)) {
          warnTwelveOnce("ndx-exchange", `^NDX: Twelve Data Börse ${exchangeName} ist nicht NASDAQ`);
          logTwelveFailure(sym, http, j, `Börse ${exchangeName} ist nicht NASDAQ`);
          logged = true;
          throw new Error("twelve");
        }
      }
      // Twelve liefert neu→alt; wir brauchen alt→neu
      const rows = [...j.values].reverse().map((v) => ({
        d: String(v.datetime || "").slice(0, 10), o: +v.open || +v.close, c: +v.close, h: +v.high, l: +v.low, v: +(v.volume || 0)
      })).filter((x) => Number.isFinite(x.c) && Number.isFinite(x.h) && Number.isFinite(x.l));
      if (rows.length < 30) {
        logTwelveFailure(sym, http, j, `nur ${rows.length} Kerzen`);
        logged = true;
        throw new Error("twelve");
      }
      const settled = settleBars(rows, sym);
      const twelveClose = settled.at(-1) && settled.at(-1).c;
      const stored = storedQuotePrice(sym);
      const yahooClose = await yahooLastClose(sym);
      if (!twelveClosePlausible(twelveClose, [stored, yahooClose])) {
        console.warn(`${sym}: Twelve-Schluss ${twelveClose} weicht mehr als 20 % vom gespeicherten Kurs ${stored ?? "—"} oder von Yahoo ${yahooClose ?? "—"} ab, Reihe verworfen`);
        logged = true;
        throw new Error("twelve");
      }
      await sleep(8000); // Free-Tier schonen
      twelveOk += 1;
      return { rows: settled, name: (j.meta && j.meta.symbol) || sym, closeSrc: "twelve" };
    } catch (error) {
      if (!logged) logTwelveFailure(sym, http, body, error && error.message ? error.message : "Abruf fehlgeschlagen");
      await sleep(2000 * (t + 1));
    }
  }
  return null;
}

function settleBars(rows, sym) {
  if (MOCK || rows.length < 2 || !dropsOpenCashBar(sym)) return rows;
  if (rows.at(-1).d === nyYmd() && !cashSessionClosed()) return rows.slice(0, -1);
  return rows;
}
const staleWarned = new Set();
function warnStaleOnce(sym, last, expected) {
  if (MOCK || staleWarned.has(sym)) return;
  staleWarned.add(sym);
  console.warn(`${sym}: letzte Kerze ${last} ist älter als die Sitzung ${expected}`);
}
function storedQuotePrice(sym) {
  for (const rows of Object.values((prev && prev.quotes) || {})) {
    const row = (rows || []).find((item) => item && item.symbol === sym);
    if (row && row.price > 0) return row.price;
  }
  return null;
}
async function yahooLastClose(sym) {
  const pending = yahooCache.get(`${sym}|5y|1d`);
  if (!pending) return null;
  const pack = await pending;
  const row = pack && pack.rows && pack.rows.at(-1);
  return row && row.c > 0 ? row.c : null;
}
const candleCache = new Map();
async function candles(sym) {
  if (!candleCache.has(sym)) candleCache.set(sym, loadCandles(sym));
  return candleCache.get(sym);
}
async function loadCandles(sym) {
  if (MOCK) {
    let p = 50 + rnd() * 400; const rows = []; const anchor = Date.now();
    for (let i = 251; i >= 0; i--) {
      p *= 1 + (rnd() - 0.47) * 0.03;
      const open = i > 40 && i % 70 === 0 ? p * 1.12 : p * (0.99 + rnd() * 0.02);
      const high = Math.max(open, p) * (1.01 + rnd() * 0.03);
      const low = Math.min(open, p) * (0.99 - rnd() * 0.01);
      const volume = (i > 40 && i % 70 === 0 ? 4 : 1) * (3e5 + rnd() * 5e6);
      rows.push({ d: nyYmd(new Date(anchor - i * 86400000)), o: open, c: p, h: high, l: low, v: volume });
      if (i > 40 && i % 70 === 0) p = open;
    }
    return { rows, name: sym };
  }
  const y = await candlesYahoo(sym);
  const expected = expectedLastNyseSession();
  let pack = y;
  let fromTwelve = false;
  if (pack && dropsOpenCashBar(sym) && SESSION_RECOVERY.has(sym) && seriesStale(pack, expected)) {
    const yahooEnd = lastBarDate(pack);
    const recovered = await recoverStaleDaily(pack, {
      expected,
      mapped: !!TD_MAP[sym],
      loadTwelve: () => candlesTwelve(sym),
    });
    if (recovered.pack) pack = recovered.pack;
    if (recovered.twelve && lastBarDate(pack) > yahooEnd) {
      fromTwelve = true;
      pack = { ...pack, closeSrc: "twelve" };
      console.warn(`${sym}: Yahoo endet ${yahooEnd}, Twelve Data endet ${lastBarDate(pack)}`);
    }
    if (seriesStale(pack, expected)) {
      const hourly = await candlesYahoo(sym, "5d", "1h");
      const filled = completeExpectedSession(pack, hourly && hourly.rows, expected);
      if (filled !== pack) {
        const closeAt = hourlyCloseAt(filled.rows);
        pack = { ...filled, closeSrc: "hourly", ...(closeAt ? { closeAt } : {}) };
        fromTwelve = false;
        console.warn(`${sym}: Tageskerze ${expected} aus der Stundenkerze ${filled.rows.at(-1).c}`);
      }
    }
    if (seriesStale(pack, expected) && INDEX_PROXY[sym]) {
      const proxySymbol = INDEX_PROXY[sym];
      const etf = await candlesYahoo(proxySymbol);
      const proxied = applyIndexProxy(pack, etf && etf.rows, expected, proxySymbol);
      if (proxied !== pack) {
        pack = proxied;
        fromTwelve = false;
        console.warn(`${sym}: kein Indexschluss ${expected}, Proxy ${proxySymbol} ${pack.rows.at(-1).c}`);
      }
    }
    if (seriesStale(pack, expected)) warnStaleOnce(sym, lastBarDate(pack), expected);
  }
  if (pack) { if (fromTwelve) srcTwelve++; else srcYahoo++; return pack; }
  const td = await candlesTwelve(sym);
  if (td) { srcTwelve++; return td; }
  fails++;
  return null;
}
async function pool(items, fn, n = 5) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); await sleep(120); } })); return out; }

const r2 = (v, d = 1) => v == null || !Number.isFinite(+v) ? null : +(+v).toFixed(d);
const dist = (last, ma) => ma ? (last / ma - 1) * 100 : null;

function stats(rows) {
  const c = rows.map((r) => r.c), last = c.at(-1), s50 = sma(c, 50), s200 = sma(c, 200), e10 = ema(c, 10), e20 = ema(c, 20), atr = atr14(rows);
  const r63 = ret(c, 63), r21 = ret(c, 21);
  return { close: last, ema10: e10, ema20: e20, sma50: s50, sma200: s200, atr, atrExt: s50 != null && atr > 0 ? (last - s50) / atr : null, dist10: dist(last, e10), dist20: dist(last, e20),
    ema21: ema(c, 21), ema50: ema(c, 50), avgVol10: avg(rows.slice(-10).map((r) => r.v || 0)), dv5: avg(rows.slice(-5).map((r) => r.c * (r.v || 0))), vol1w: avg(rows.slice(-5).map((r) => (r.h - r.l) / r.l * 100)), hi52: Math.max(...rows.map((r) => r.h)), r1: ret(c, 1), r5: ret(c, 5), r21, r63, perf: r63 == null || r21 == null ? null : 0.6 * r63 + 0.4 * r21, fresh: s50 != null && last > s50 && c.slice(-15, -3).some((v) => v < s50) };
}
function rowsUntil(rows, date) {
  let n = rows.length;
  while (n > 0 && rows[n - 1].d > date) n--;
  return n === rows.length ? rows : rows.slice(0, n);
}
function scorePack(stocks, etfs, context = {}) {
  const leg = (label, known, pass, list) => ({ label, pct: coveredPct(list, known, pass) });
  const breadth = [
    leg("> EMA10", (u) => u.ema10 != null, (u) => u.close > u.ema10, stocks),
    leg("> EMA20", (u) => u.ema20 != null, (u) => u.close > u.ema20, stocks),
    leg("> SMA50", (u) => u.sma50 != null, (u) => u.close > u.sma50, stocks),
    leg("> SMA200", (u) => u.sma200 != null, (u) => u.close > u.sma200, stocks),
    leg("> EMA21", (u) => u.ema21 != null, (u) => u.close > u.ema21, stocks)
  ];
  const etfBreadth = [
    leg("> EMA20", (e) => e.ema20 != null, (e) => e.close > e.ema20, etfs),
    leg("> SMA50", (e) => e.sma50 != null, (e) => e.close > e.sma50, etfs),
    leg("> SMA200", (e) => e.sma200 != null, (e) => e.close > e.sma200, etfs)
  ];
  const etfLegs = [etfBreadth[0].pct, etfBreadth[1].pct].filter((n) => Number.isFinite(n));
  const etfBreadthScore = etfs.length && etfLegs.length ? Math.round(etfLegs.reduce((s, n) => s + n, 0) / etfLegs.length) : null;
  const narratives = Object.entries(THEMES).flatMap(([name]) => {
    const m = stocks.filter((u) => u.theme === name);
    if (!m.length) return [];
    const ranked = m.map((u) => u.rs).filter((v) => Number.isFinite(v));
    const strength = ranked.length ? Math.round(avg(ranked)) : 0;
    const thrust = r2(avg(m.map((u) => u.r21)));
    const alive = thrust != null && thrust > -2;
    // Ein positiver Monat ist keine nachlassende Phase, auch wenn die Stärke noch niedrig ist.
    const status = strength >= 60 && thrust > 0 ? "Active" : (strength >= 45 && alive) || (thrust != null && thrust > 0) ? "Emerging" : "Fading";
    return [{ name, strength, thrust, thrustUnit: "1M", members: m.length, leaders: [...m].sort((a, b) => (b.rs || 0) - (a.rs || 0)).slice(0, 3).map((u) => u.t), status }];
  });
  const stockLegs = [breadth[1].pct, breadth[2].pct].filter((n) => Number.isFinite(n));
  const stockBreadthScore = stockLegs.length ? Math.round(stockLegs.reduce((s, n) => s + n, 0) / stockLegs.length) : null;
  const blendedBreadth = !Number.isFinite(stockBreadthScore) ? etfBreadthScore
    : !Number.isFinite(etfBreadthScore) ? stockBreadthScore
    : Math.round(stockBreadthScore * 0.55 + etfBreadthScore * 0.45);
  const qqq = context.qqq;
  const indexBits = qqq ? [qqq.sma50 != null && qqq.close > qqq.sma50, qqq.sma200 != null && qqq.close > qqq.sma200] : [];
  const indexTrend = indexBits.length === 2 && indexBits.every((bit) => bit !== undefined) && qqq.sma50 != null && qqq.sma200 != null
    ? (indexBits[0] && indexBits[1] ? 100 : indexBits[0] || indexBits[1] ? 50 : 0)
    : null;
  const vix = context.vix;
  const vixScore = vix > 0 ? (vix < 16 ? 85 : vix < 20 ? 65 : vix < 28 ? 35 : 10) : null;
  const creditScore = Number.isFinite(context.credit) ? (context.credit > 1 ? 75 : context.credit > -1 ? 50 : 25) : null;
  const comps = [
    { name: "Breadth", value: blendedBreadth },
    { name: "Momentum", value: pct(stocks, (u) => u.r21 > 0) },
    { name: "Narratives", value: narratives.length ? Math.round(pct(narratives, (n) => n.status !== "Fading")) : null },
    { name: "Indextrend", value: indexTrend },
    { name: "VIX", value: vixScore },
    { name: "Kredit", value: creditScore },
    ...(etfBreadthScore != null ? [{ name: "ETF-Breadth", value: etfBreadthScore }] : [])
  ].filter((c) => Number.isFinite(c.value));
  const scored = comps.filter((c) => c.name !== "ETF-Breadth");
  const scoreMean = avg(scored.map((c) => c.value));
  const score = scoreMean == null ? null : Math.round(scoreMean);
  let state = score == null ? "UNBEKANNT" : [[80, "SEHR OFFENSIV"], [65, "OFFENSIV"], [45, "SELEKTIV"], [30, "DEFENSIV"], [0, "RISK OFF"]].find(([m]) => score >= m)[1];
  const qqqBelow200 = !!(qqq && qqq.sma200 != null && qqq.close < qqq.sma200);
  if (qqqBelow200 && (state === "OFFENSIV" || state === "SEHR OFFENSIV")) state = "SELEKTIV";
  const topNar = [...narratives].sort((a, b) => b.strength - a.strength)[0];
  return { breadth, etfBreadth, etfBreadthScore, narratives, stockBreadthScore, comps, score, state, rawState: state, qqqBelow200, topNar };
}

function confirmRegime(previous, proposed, recentRaw) {
  if (!previous || previous === "UNBEKANNT") return proposed;
  if (proposed === previous) return previous;
  const last = (recentRaw || []).slice(-3);
  if (last.length >= 3 && last.every((state) => state === proposed)) return proposed;
  return previous;
}
function healthScore(Q, aboveSma200, sma50Breadth, sma200Breadth) {
  const above = (ma) => ma != null && Q.close > ma;
  const flags = [above(Q.ema20), above(Q.sma50), aboveSma200 === true, Q.ema20 != null && Q.sma50 != null && Q.ema20 > Q.sma50];
  if (Number.isFinite(sma50Breadth)) flags.push(sma50Breadth / 100);
  if (Number.isFinite(sma200Breadth)) flags.push(sma200Breadth / 100);
  const mean = avg(flags.map(Number));
  return mean == null ? null : Math.round(mean * 100);
}
const pct = (arr, f) => arr.length ? Math.round(arr.filter(f).length / arr.length * 100) : 0;

// Pre-Market-Veränderung (letzter Pre-Market-Kurs vs. Vortagesschluss), Yahoo 5-Min-Kerzen inkl. Pre/Post
async function pre(sym) {
  if (MOCK) return r2((rnd() - 0.5) * 8, 2);
  try {
    const r = await pull(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=5m&range=1d&includePrePost=true`, { "User-Agent": "Mozilla/5.0" });
    const res = (await r.json()).chart.result[0], start = res.meta.currentTradingPeriod.regular.start, pc = res.meta.chartPreviousClose, cl = res.indicators.quote[0].close; let last = null;
    (res.timestamp || []).forEach((t, i) => { if (t < start && cl[i] != null) last = cl[i]; });
    return last && pc ? r2((last / pc - 1) * 100, 2) : null;
  } catch { return null; }
}
// Validieren → nur gültige, inhaltlich geänderte Ergebnisse atomar schreiben; sonst bleibt der alte Stand
function finish(out) {
  const errs = validate(out); if (U.length < 10) errs.push(`Universum zu klein (${U.length})`);
  if (errs.length) { console.error("Validierung fehlgeschlagen – data.json bleibt unverändert:\n- " + errs.join("\n- ")); process.exit(1); }
  // generated, premktAt und Zeitstempel (asOf mit Uhrzeit) sind Laufzeit, kein neuer Datenstand. Ein Sitzungsdatum (asOf ohne Uhrzeit) zählt.
  const strip = (o) => JSON.stringify(o, (k, v) => (k === "generated" || k === "premktAt" || (k === "asOf" && typeof v === "string" && v.includes("T")) ? undefined : v));
  if (prev.meta && !MOCK && strip(prev) === strip(out)) { console.log("Keine inhaltliche Änderung – nichts geschrieben."); return; }
  fs.writeFileSync(OUT + ".tmp", JSON.stringify(out)); fs.renameSync(OUT + ".tmp", OUT);
  console.log(`OK ${OUT}: ${U.length} Titel, Regime ${score} ${state}` + (fails ? ` | partial: ${fails} Abrufe fehlgeschlagen` : "") + ` | yahoo=${srcYahoo} twelve=${srcTwelve}`);
}
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const customUniverse = !!CFG.themes;
const listed = customUniverse ? { rows: [], source: "config" } : await loadConstituents({ mock: MOCK, pull });
const listedByTicker = new Map(listed.rows.map((row) => [row.t, row]));
const tickers = [...new Set([
  ...(customUniverse ? [] : listed.rows.map((row) => row.t)),
  ...Object.values(THEMES).flat(),
  ...MEGA,
])];
const [qqq, ...res] = await pool(["QQQ", ...tickers], candles, MOCK ? 8 : 6);
if (!qqq) { console.error("QQQ nicht ladbar – data.json bleibt unverändert"); process.exit(1); }
const stockSeries = tickers.map((t, i) => {
  if (!res[i] || res[i].rows.length <= 63) return null;
  const listedRow = listedByTicker.get(t);
  return {
    t,
    name: (listedRow && listedRow.name) || res[i].name || t,
    theme: themeFor(t, THEMES) || (listedRow && (listedRow.sector || listedRow.index)) || "Mega Caps",
    market: (listedRow && listedRow.market) || "US",
    index: (listedRow && listedRow.index) || "",
    rows: res[i].rows,
  };
}).filter(Boolean);
const scoredStocks = stockSeries.map((s) => ({ t: s.t, name: s.name, theme: s.theme, market: s.market, index: s.index, ...stats(s.rows) }));
const U = [
  ...rankRs(scoredStocks.filter((row) => row.market !== "EU")),
  ...rankRs(scoredStocks.filter((row) => row.market === "EU")),
];
const fundamentals = await loadFundamentals(stockSeries.map((row) => row.t), { mock: MOCK || customUniverse, pull, pool });
const crypto = await loadCryptoScan({ mock: MOCK || customUniverse, pull, pool }) || prev.crypto || null;
const macro = await loadMacro({ mock: MOCK || customUniverse, pull }) || prev.macro || null;

const Q = stats(qqq.rows), closes = qqq.rows.map((r) => r.c);

// ETF-Breadth / Theme-ETF relative Stärke (zusätzlich zu Einzeltitel-Universum)
const etfSyms = [...new Set(["SPY", ...REGIME_ETFS, ...Object.values(ETF_THEMES)])];
const etfRaw = await pool(etfSyms, candles, MOCK ? 8 : 4);
const etfSeries = etfSyms.map((t, i) => etfRaw[i] && etfRaw[i].rows.length > 40 ? { t, name: etfRaw[i].name, rows: etfRaw[i].rows } : null).filter(Boolean);
const etfRows = etfSeries.map((s) => ({ t: s.t, name: s.name, ...stats(s.rows) }));
const themeBySym = new Map(Object.entries(ETF_THEMES).map(([name, sym]) => [sym, name]));
const spySeries = etfSeries.find((s) => s.t === "SPY");
const momentumMap = keepSection("momentumMap", () => buildMomentumMap(
  etfSeries.filter((s) => themeBySym.has(s.t)).map((s) => ({ symbol: s.t, name: themeBySym.get(s.t), rows: s.rows })),
  spySeries ? spySeries.rows : []
), prev.momentumMap || { points: [], xDomain: { min: -5, max: 5, step: 2.5 }, yDomain: { min: -5, max: 5, step: 2.5 } });
const spyE = etfRows.find((e) => e.t === "SPY");
const rspPack = await candles("RSP");
let rspVsSpy = null;
if (rspPack && spySeries) {
  const rspRet = ret(rspPack.rows.map((row) => row.c), 21);
  const spyRet = ret(spySeries.rows.map((row) => row.c), 21);
  if (rspRet != null && spyRet != null) rspVsSpy = r2(rspRet - spyRet);
}
const etfVsSpy = etfRows.filter((e) => e.t !== "SPY" && spyE).map((e) => ({
  symbol: e.t,
  theme: Object.entries(ETF_THEMES).find(([, s]) => s === e.t)?.[0] || (REGIME_ETFS.includes(e.t) ? "Sektor/Markt" : "—"),
  rs1m: r2(e.r21 - (spyE.r21 || 0)),
  r1m: r2(e.r21),
  aboveEma20: e.close > e.ema20,
  aboveSma50: !!(e.sma50 && e.close > e.sma50)
})).sort((a, b) => (b.rs1m ?? -999) - (a.rs1m ?? -999));
// ETF-Breadth steckt schon in Breadth (55/45). scorePack mittelt sie nicht ein zweites Mal.
const vixPack = await candles("^VIX");
const hygPack = await candles("HYG");
const lqdPack = await candles("LQD");
const credit = hygPack && lqdPack ? r2((ret(hygPack.rows.map((row) => row.c), 21) ?? 0) - (ret(lqdPack.rows.map((row) => row.c), 21) ?? 0)) : null;
const regimeContext = { qqq: Q, vix: vixPack && vixPack.rows.length ? vixPack.rows.at(-1).c : null, credit };
const { breadth, etfBreadth, etfBreadthScore, narratives, stockBreadthScore, comps, score, state: rawState, qqqBelow200, topNar } = scorePack(U, etfRows, regimeContext);
let state = rawState;
const hScore = healthScore(Q, Q.sma200 != null && Q.close > Q.sma200, breadth[2].pct, breadth[3].pct);
const hState = hScore >= 70 ? "STARK" : hScore >= 45 ? "NEUTRAL" : "SCHWACH";
const modifiers = [Q.close < Q.ema20 && "UNTER EMA20", Q.atrExt >= 6 && "EXTENDED", Q.r5 > 0 && hScore < 55 && "ERHOLUNG"].filter(Boolean);
const quality = (u) => u.sma50 != null && u.rs >= T.leaderRs && u.close > u.sma50 ? "Leader" : u.rs != null && u.rs < 40 ? "Laggard" : "Neutral";
const opportunityRow = (u) => ({ ticker: u.t, name: u.name, rs: u.rs, thrust: r2(u.r5), thrustUnit: "1W", quality: quality(u), narrative: u.theme, market: u.market,
  structure: [u.fresh && "Fresh", u.atrExt >= T.extAtr && "Extended", u.sma50 && u.close < u.ema20 && u.close > u.sma50 && "Reset", Math.abs(u.dist20) <= 1.5 && u.close > u.sma50 && u.ema10 > u.ema20 && "EMA20 Pullback"].filter(Boolean) });
const leaders = [...U].sort((a, b) => b.rs - a.rs).slice(0, 40);
const laggards = [...U].filter((u) => u.rs != null && u.rs < 40).sort((a, b) => a.rs - b.rs).slice(0, 40);
const opportunities = [...leaders, ...laggards.filter((row) => !leaders.some((lead) => lead.t === row.t))].map(opportunityRow);
function adr20Of(rows) {
  const tail = rows.slice(-20).filter((row) => row.c > 0 && row.h >= row.l);
  return tail.length >= 10 ? r2(avg(tail.map((row) => (row.h - row.l) / row.c * 100))) : null;
}
const scan = stockSeries.map((series) => {
  const u = U.find((row) => row.t === series.t);
  if (!u) return null;
  const closes = series.rows.map((row) => row.c);
  const fund = fundamentals.get(series.t) || {};
  return {
    ticker: series.t, name: u.name, theme: u.theme, market: u.market, index: u.index, close: r2(u.close, 2), rs: u.rs, atrExt: r2(u.atrExt),
    perf1m: r2(u.r21), perf3m: r2(u.r63), perf6m: r2(ret(closes, 126)),
    adr: adr20Of(series.rows), vol1w: r2(u.vol1w), avgVol: Math.round(u.avgVol10 || 0), dv: Math.round((u.dv5 || 0) / 1e6),
    distEma20: r2(u.dist20),
    distEma21: u.ema21 ? r2((u.close / u.ema21 - 1) * 100) : null,
    distEma50: u.ema50 ? r2((u.close / u.ema50 - 1) * 100) : null,
    stack: !!(u.ema10 > u.ema20 && u.sma50 && u.ema20 > u.sma50 && u.close > u.sma50),
    aboveSma50: !!(u.sma50 && u.close > u.sma50),
    distHigh: u.hi52 ? r2((u.close / u.hi52 - 1) * 100) : null,
    ...setupFields(series.rows),
    marketCap: fund.marketCap ?? null,
    trailingPE: fund.trailingPE == null ? null : r2(fund.trailingPE, 1),
    forwardPE: fund.forwardPE == null ? null : r2(fund.forwardPE, 1),
    profitMargin: fund.profitMargin == null ? null : r2(fund.profitMargin * 100, 1),
    revenueGrowth: fund.revenueGrowth == null ? null : r2(fund.revenueGrowth * 100, 1),
    earningsGrowth: fund.earningsGrowth == null ? null : r2(fund.earningsGrowth * 100, 1),
    debtToEquity: fund.debtToEquity == null ? null : r2(fund.debtToEquity, 1),
    grossMargin: fund.grossMargin == null ? null : r2(fund.grossMargin * 100, 1),
  };
}).filter(Boolean);
const screener = U.filter((u) => u.rs >= T.screenRs && u.sma50 && u.close > u.sma50).sort((a, b) => b.rs - a.rs).slice(0, 25).map((u) => ({ ticker: u.t, close: r2(u.close, 2), rs1m: u.rs, atrExt: r2(u.atrExt), distEma20: r2(u.dist20), narrative: u.theme }));

// Martin-Luk-Board: Näherung seiner 3 TradingView-Screener (Marktkap. wird über Tagesumsatz angenähert)
const row = (u) => ({ ticker: u.t, mega: MEGA.includes(u.t), theme: u.theme, close: r2(u.close, 2), perf1m: r2(u.r21), vol1w: r2(u.vol1w), avgVol: Math.round(u.avgVol10), dv: Math.round(u.dv5 / 1e6), distEma21: r2((u.close / u.ema21 - 1) * 100), distEma50: r2((u.close / u.ema50 - 1) * 100), distHigh: r2((u.close / u.hi52 - 1) * 100), perf1w: r2(u.r5), rs: u.rs, atrExt: r2(u.atrExt) });
const liquid = U.filter((u) => u.avgVol10 > T.avgVol);
const leader = liquid.filter((u) => u.dv5 > T.dvLeader).sort((a, b) => b.r21 - a.r21).slice(0, 20).map(row);
const themeCount = {}; leader.slice(0, 10).forEach((r) => (themeCount[r.theme] = (themeCount[r.theme] || 0) + 1));
const potent = liquid.filter((u) => u.dv5 > T.dvOther && u.close > u.ema50 && u.close >= u.ema21 && u.vol1w > T.vol1w).sort((a, b) => b.vol1w - a.vol1w).slice(0, 20).map(row);
const cand = liquid.filter((u) => u.dv5 > T.dvOther && u.vol1w > T.vol1w).sort((a, b) => b.vol1w - a.vol1w).slice(0, 40), pcs = await pool(cand.map((u) => u.t), pre, 4);
const premarket = cand.map((u, i) => ({ ...row(u), premkt: pcs[i] })).filter((r) => r.premkt != null).sort((a, b) => Math.abs(b.premkt) - Math.abs(a.premkt)).slice(0, 15);
const mega = MEGA.map((t) => U.find((u) => u.t === t)).filter(Boolean).map(row);
// ETFs: Index- und Sektor-Überblick inkl. Relativstärke gegen SPY
const ETFS = [["SPY","S&P 500","Index"],["QQQ","Nasdaq 100","Index"],["IWM","Russell 2000","Index"],["DIA","Dow Jones","Index"],["XLK","Technologie","Sektor"],["XLF","Finanzen","Sektor"],["XLE","Energie","Sektor"],["XLV","Gesundheit","Sektor"],["XLY","Zykl. Konsum","Sektor"],["XLP","Basiskonsum","Sektor"],["XLI","Industrie","Sektor"],["XLU","Versorger","Sektor"],["XLB","Grundstoffe","Sektor"],["XLRE","Immobilien","Sektor"],["XLC","Kommunikation","Sektor"],["SMH","Halbleiter","Sektor"]];
const ed = await pool(ETFS, async ([t]) => candles(t), 4);
const E = ETFS.map(([t, n, g], i) => (ed[i] && ed[i].rows.length > 63 ? { t, name: n, theme: g, ...stats(ed[i].rows) } : null)).filter(Boolean);
rankRs(E);
const spy = E.find((u) => u.t === "SPY");
const etfs = E.map((u) => ({ ...row(u), name: u.name, rel: spy ? r2(u.r21 - spy.r21) : null }));
const martin = { etfs, mega, leader, themeCount, potent, premarket, premktAt: new Date().toISOString() };

async function futureAlignment(symbol, liveRows, indexRows) {
  if (MOCK || !FUTURES[symbol] || !liveRows || !indexRows || indexRows.length < 6) return null;
  const end = indexRows.at(-1) && indexRows.at(-1).d;
  if (!end) return null;
  const weekFrom = indexRows.at(-6).d;
  const reference = closeOnDate(liveRows, end);
  const candidates = (await Promise.all(quarterlySymbols(symbol, end).map(async (contract) => {
    quoteExtra += 1;
    const pack = await candlesYahoo(contract, "3mo");
    const rows = pack && pack.rows;
    if (!rows || !rows.length) { quoteMiss += 1; console.warn(`${symbol}: ${contract} ohne Tageskerze`); return null; }
    return { symbol: contract, close: closeOnDate(rows, end), rows };
  }))).filter(Boolean);
  const chosen = selectContract(reference, candidates);
  const contract = candidates.find((item) => item && item.symbol === chosen);
  const basis = chosen ? "contract" : "continuous";
  const rollWeek = basis === "continuous" && rollInWindow(liveRows, candidates, weekFrom, end);
  if (!chosen) noteFallback(symbol);
  if (chosen) console.log(`Future ${symbol}: 1T/1W aus ${chosen}, Tageskerze ${end}`);
  else console.warn(`Future ${symbol}: kein Kontrakt zur Tageskerze ${end}${rollWeek ? ", Rollwoche, 1W leer" : ""}, fortlaufende Reihe`);
  quoteExtra += 1;
  const hourly = await candlesYahoo(chosen || symbol, "10d", "1h");
  if (!hourly) { quoteMiss += 1; console.warn(`${symbol}: keine Stundenkerzen`); }
  const close = cashSessionClose(hourly && hourly.rows, end);
  const settle = close ? (earlyCloseYmd(end) ? "13:00" : "16:00") : "daily";
  if (!close) { noteFallback(symbol); console.warn(`${symbol}: keine Kassa-Stundenkerze am ${end}, Rendite aus der Tageskerze`); }
  const last = liveRows.at(-1);
  const sameInstrument = !contract || !last || !!selectContract(last.c, [{ symbol: contract.symbol, close: closeOnDate(contract.rows, last.d) }]);
  if (contract && !sameInstrument) { noteFallback(symbol); console.warn(`${symbol}: letzter Kurs ist nicht mehr ${contract.symbol}, Overnight bleibt leer`); }
  else if (rollWeek) console.warn(`${symbol}: Rollwoche, Overnight bleibt leer`);
  return futureQuoteReturns(liveRows, indexRows, { contractRows: contract ? contract.rows : null, cashClose: close ? { d: end, c: close } : null, basis, rollWeek, settle, allowOvernight: sameInstrument && !rollWeek });
}

async function commodityRoll(symbol, liveRows) {
  if (MOCK || symbol !== "CL=F" || !liveRows || liveRows.length < 6) return { day: false, week: false };
  const end = liveRows.at(-1).d;
  const names = monthlySymbols(symbol, end);
  const candidates = (await Promise.all(names.map(async (contract) => {
    quoteExtra += 1;
    const pack = await candlesYahoo(contract, "3mo");
    const rows = pack && pack.rows;
    if (!rows || !rows.length) { quoteMiss += 1; console.warn(`${symbol}: ${contract} ohne Tageskerze`); return null; }
    return { symbol: contract, rows };
  }))).filter(Boolean);
  if (!candidates.length) {
    noteFallback(symbol);
    console.warn(`${symbol}: Rollprüfung ohne Kontrakt, 1W bleibt stehen`);
    return { day: false, week: false };
  }
  const week = rollInWindow(liveRows, candidates, liveRows.at(-6).d, end);
  const day = rollInWindow(liveRows, candidates, liveRows.at(-2).d, end);
  if (week || day) {
    noteRoll(symbol);
    console.warn(`${symbol}: Rollwoche${week ? ", 1W leer" : ""}${day ? ", 1T leer" : ""}`);
  }
  return { day, week };
}
const quotes = {};
for (const [g, list] of Object.entries(QUOTES)) {
  const loaded = await pool(list, async ([symbol, name]) => {
    const pack = await candles(symbol);
    return { name, symbol, rows: pack?.rows || null, pending: pack?.pending || null, closeSrc: pack?.closeSrc || null, closeAt: pack?.closeAt || null, proxy: pack?.proxy || null };
  }, 3);
  quotes[g] = await buildQuoteGroup(loaded, (prev.quotes && prev.quotes[g]) || [], {
    alignFuture: futureAlignment,
    rollCommodity: commodityRoll,
    noteFallback,
    noteRoll,
    fallbackSymbols,
    rollSymbols,
    warn: (message) => console.warn(message),
    completePending: async (item) => {
      const lastUtc = item.rows.at(-1).utc || item.rows.at(-1).d;
      if (dropsOpenCashBar(item.symbol) || item.symbol.includes("=") || !item.pending || lastUtc >= item.pending) return;
      quoteExtra += 1;
      const hourly = await candlesYahoo(item.symbol, "5d", "1h");
      if (!hourly) { quoteMiss += 1; console.warn(`${item.symbol}: Stundenkerze für den fehlenden Tagesschluss fehlt`); }
      const completed = appendSessionClose(item.rows, hourly && hourly.rows);
      if (completed !== item.rows) {
        const added = completed.at(-1);
        console.log(`${item.symbol}: Tagesschluss aus der Stundenkerze ${added.utc} ${added.c}`);
        item.rows = completed;
        item.closeSrc = "hourly";
        const closeAt = hourlyCloseAt(completed);
        if (closeAt) item.closeAt = closeAt;
      } else { noteRoll(item.symbol); console.warn(`${item.symbol}: Tageskerze ${item.pending} ohne Schluss, Sitzung noch nicht abgeschlossen`); }
    },
  });
  for (const row of quotes[g]) {
    if (row && row.closeSrc && (String(row.symbol).startsWith("^") || row.symbol === "QQQ")) {
      console.log(`${row.symbol}: Schluss ${row.closeSrc}${row.proxy ? " " + row.proxy : ""} ${row.asOf} ${row.price}${row.closeAt ? " " + row.closeAt : ""}`);
    }
  }
}
console.log(`Quotes: ${quoteExtra} Zusatzabrufe, ${quoteMiss} ohne Kerze, ${quoteFallback} Fallbacks, ${quoteRoll} Roll/offen`);

// Earnings-Kalender (Finnhub, optional): Secret FINNHUB_KEY in der Action setzen; bei Fehler bleibt der alte Stand
let earnings = prev.earnings || null;
const fkey = process.env.FINNHUB_KEY;
if (MOCK) earnings = { asOf: new Date().toISOString(), map: Object.fromEntries(tickers.slice(0, 10).map((t, i) => [t, { date: new Date(Date.now() + (i * 2 + 1) * 864e5).toISOString().slice(0, 10), hour: ["bmo", "amc", "dmh"][i % 3] }])) };
else if (fkey) {
  try {
    const f = new Date().toISOString().slice(0, 10), to = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const r = await pull(`https://finnhub.io/api/v1/calendar/earnings?from=${f}&to=${to}`, { "X-Finnhub-Token": fkey });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const set = new Set([...tickers, ...MEGA]), map = {};
    ((await r.json()).earningsCalendar || []).filter((e) => set.has(e.symbol)).sort((a, b) => b.date.localeCompare(a.date)).forEach((e) => (map[e.symbol] = { date: e.date, hour: e.hour || "" }));
    earnings = { asOf: new Date().toISOString(), map };
  } catch (e) { console.warn("Earnings-Kalender nicht geladen:", e.message); }
}
const calendar = nyYmd();
const sessionDate = qqq.rows.at(-1).d;
const histPoint = {
  date: sessionDate,
  source: "live",
  method: METHOD,
  regime: score,
  health: hScore,
  state,
  breadth: stockBreadthScore,
  etfBreadth: etfBreadthScore,
  topTheme: topNar ? topNar.name : null,
  topThemeStr: topNar ? topNar.strength : null
};
const stored = new Map((prev.history || []).filter((h) => h && h.date && h.date < calendar && h.date !== sessionDate && h.regime != null).map((h) => [h.date, h]));
const qDates = new Set(qqq.rows.map((bar) => bar.d).filter((d) => d && d < sessionDate));
const pastDates = [...new Set([...qDates, ...stored.keys()])].sort().slice(-89);
// Unmarkierter Altbestand bleibt unverändert. Nur explizite Backfills dürfen sich ändern.
const datesToScore = pastDates.filter((d) => {
  const h = stored.get(d);
  if (!qDates.has(d) || (h && h.source == null)) return false;
  if (!h || h.method !== METHOD) return true;
  return h.source === "backfill" && h.health == null;
});

// Warmup bleibt von den 1y-Live- und Regime-Metriken getrennt. Jede MA verwendet
// nur Kerzen eines Anbieters; ein Kurs von einem anderen Datum zählt nicht.
const validClose = (row) => /^\d{4}-\d{2}-\d{2}$/.test(row.d) && Number.isFinite(row.c) && row.c > 0;
function aboveMA(rows, n) {
  const bars = [...new Map(rows.filter(validClose).map((row) => [row.d, row])).values()].sort((a, b) => a.d.localeCompare(b.d));
  const above = new Map();
  for (let i = n - 1; i < bars.length; i++) {
    const ma = avg(bars.slice(i - n + 1, i + 1).map((bar) => bar.c));
    above.set(bars[i].d, bars[i].c > ma);
  }
  return above;
}
const longRows = new Map();
let twelveWarmup = Promise.resolve();
async function warmSma200(sym, rows, dates) {
  const above = aboveMA(rows, 200);
  if (MOCK || dates.every((d) => above.has(d))) return above;
  function addCoveredDays(series) {
    if (!series) return;
    if (series.rows && series.rows.length > ((longRows.get(sym) || []).length)) longRows.set(sym, series.rows);
    for (const [d, value] of aboveMA(series.rows, 200)) if (!above.has(d)) above.set(d, value);
  }
  addCoveredDays(await candlesYahoo(sym, "2y"));
  if (TD_KEY && dates.some((d) => !above.has(d))) {
    // Warmup-Fallbacks nach den Live-Abrufen serialisieren (Twelve-Free-Tier).
    const request = twelveWarmup.then(() => candlesTwelve(sym, 504));
    twelveWarmup = request;
    addCoveredDays(await request);
  }
  return above;
}
const qSma200 = await warmSma200("QQQ", qqq.rows, datesToScore);
const coveredQDates = datesToScore.filter((d) => qSma200.has(d));
const stockMAs = !datesToScore.length ? [] : await pool(stockSeries, async (s) => ({
  sma50: aboveMA(s.rows, 50),
  sma200: await warmSma200(s.t, s.rows, coveredQDates)
}));
const minCoverage = Math.max(10, Math.ceil(tickers.length * 0.8));
function historicalHealth(date) {
  const flags = (ma) => stockMAs.map((s) => s[ma].get(date)).filter((v) => v != null);
  const sma50 = flags("sma50"), sma200 = flags("sma200"), qRows = rowsUntil(qqq.rows, date).filter(validClose);
  const ready = qRows.length >= 50 && qRows.at(-1).d === date && qSma200.has(date) &&
    sma50.length >= minCoverage && sma200.length >= minCoverage;
  return {
    health: ready ? healthScore(stats(qRows), qSma200.get(date), pct(sma50, Boolean), pct(sma200, Boolean)) : null,
    healthBreadth: { sma50: sma50.length, sma200: sma200.length, total: tickers.length }
  };
}
// Regime-Lücken wie bisher aus 1y-Kerzen nachrechnen; live publizierte Werte bleiben unverändert.
function snapshot(date) {
  const scored = stockSeries.map((s) => {
    const rows = rowsUntil(s.rows, date);
    if (rows.length <= 63) return null;
    return { t: s.t, name: s.name, theme: s.theme, market: s.market, ...stats(rows) };
  }).filter(Boolean);
  const stocks = [
    ...rankRs(scored.filter((row) => row.market !== "EU")),
    ...rankRs(scored.filter((row) => row.market === "EU")),
  ];
  const etfs = etfSeries.map((s) => {
    const rows = rowsUntil(s.rows, date);
    if (rows.length <= 40) return null;
    return { t: s.t, name: s.name, ...stats(rows) };
  }).filter(Boolean);
  const qRows = rowsUntil(qqq.rows, date);
  if (stocks.length < 10 || qRows.length <= 60) return null;
  const vRows = vixPack ? rowsUntil(vixPack.rows, date) : [];
  const hRows = hygPack ? rowsUntil(hygPack.rows, date) : [];
  const lRows = lqdPack ? rowsUntil(lqdPack.rows, date) : [];
  const creditDay = hRows.length > 21 && lRows.length > 21 ? r2((ret(hRows.map((row) => row.c), 21) ?? 0) - (ret(lRows.map((row) => row.c), 21) ?? 0)) : null;
  const snap = scorePack(stocks, etfs, { qqq: stats(qRows), vix: vRows.length ? vRows.at(-1).c : null, credit: creditDay });
  return {
    date, source: "backfill", method: METHOD, regime: snap.score, state: snap.state, rawState: snap.rawState, ...historicalHealth(date),
    breadth: snap.stockBreadthScore, etfBreadth: snap.etfBreadthScore,
    topTheme: snap.topNar ? snap.topNar.name : null, topThemeStr: snap.topNar ? snap.topNar.strength : null
  };
}
const datesToScoreSet = new Set(datesToScore);
const history = [...pastDates.map((date) => {
  const h = stored.get(date);
  if (h && h.source == null) return h;
  if (h && h.method === METHOD) return datesToScoreSet.has(date) ? { ...h, ...historicalHealth(date), method: METHOD } : h;
  if (!qDates.has(date)) return h || null;
  return snapshot(date) || h || null;
}).filter(Boolean), histPoint].sort((a, b) => a.date.localeCompare(b.date));
{
  let confirmed = null;
  const raws = [];
  for (const point of history) {
    if (point === histPoint) break;
    const kept = stored.get(point.date);
    const raw = point.rawState || point.state;
    raws.push(raw);
    if (kept && (kept.source == null || kept.method === METHOD)) {
      confirmed = point.state;
      continue;
    }
    point.rawState = raw;
    point.state = confirmRegime(confirmed, raw, raws);
    confirmed = point.state;
  }
}
const priorRaw = history.filter((point) => point.date < sessionDate).slice(-2).map((point) => point.rawState || point.state);
state = confirmRegime(prev.regime && prev.regime.state, rawState, [...priorRaw, rawState]);
histPoint.state = state;
histPoint.rawState = rawState;
const priorPoint = [...history].reverse().find((point) => point.date < sessionDate && point.method === METHOD && Number.isFinite(point.regime));
const dayRef = priorPoint ? { date: priorPoint.date, score: priorPoint.regime } : { date: sessionDate, score };
const changes = [];
if (prev.regime && prev.regime.state !== state) changes.push({ tag: "REGIME", text: `Markt-Regime: ${prev.regime.state} → ${state}` });
if (prev.health && prev.health.state !== hState) changes.push({ tag: "QQQ", text: `QQQ-Health: ${prev.health.state} → ${hState}` });
const top = [...narratives].sort((a, b) => b.strength - a.strength)[0];
if (top) changes.push({ tag: "THEMA", text: `Stärkstes Thema: ${top.name} (Strength ${top.strength})` });
const pf = prev.screener ? screener.filter((s) => !prev.screener.some((p) => p.ticker === s.ticker)).map((s) => s.ticker) : [];
if (pf.length) changes.push({ tag: "SCREENER", text: `Neu im Screener: ${pf.slice(0, 6).join(", ")}` });

const tapeDates = qqq.rows.map((row) => row.d).slice(-160);
const qqqLong = MOCK ? null : await candlesYahoo("QQQ", "2y");
if (qqqLong && qqqLong.rows.length > ((longRows.get("QQQ") || []).length)) longRows.set("QQQ", qqqLong.rows);
if (!MOCK) {
  const qqqSpan = aboveMA(longRows.get("QQQ") || qqq.rows, 200);
  const prevTape = prev.health && prev.health.tape;
  const prevAt = new Map(((prevTape && prevTape.dates) || []).map((day, i) => [day, i]));
  const missing = stockSeries.filter((series) => {
    if (longRows.has(series.t)) return false;
    const known = aboveMA(series.rows, 200);
    return tapeDates.some((day) => qqqSpan.has(day) && !known.has(day) && !(prevAt.has(day) && prevTape.sma200[prevAt.get(day)] != null));
  });
  await pool(missing, async (series) => {
    const longer = await candlesYahoo(series.t, "2y");
    if (longer && longer.rows.length > series.rows.length) longRows.set(series.t, longer.rows);
  }, 4);
}
const chartRows = qqqLong && qqqLong.rows.length > qqq.rows.length ? qqqLong.rows : qqq.rows;
const emptyChart = { dates: [], o: [], h: [], l: [], c: [], v: [] };
const chart = keepSection("chart", () => ({
  dates: chartRows.map((row) => row.d),
  o: chartRows.map((row) => r2(row.o ?? row.c, 2)),
  h: chartRows.map((row) => r2(row.h, 2)),
  l: chartRows.map((row) => r2(row.l, 2)),
  c: chartRows.map((row) => r2(row.c, 2)),
  v: chartRows.map((row) => Math.round(row.v || 0))
}), (prev.health && prev.health.chart) || emptyChart);
const emptyTape = { dates: [], ema10: [], ema20: [], ema21: [], sma50: [], sma200: [], mco: [], hl: [], etfSma50: [], etfEma20: [], etfCount: [] };
const tape = keepSection("tape", () => {
  const built = buildTape(stockSeries, etfSeries, tapeDates, longRows);
  const prevTape = prev.health && prev.health.tape;
  if (prevTape && Array.isArray(prevTape.dates) && Array.isArray(prevTape.sma200) && built && Array.isArray(built.dates)) {
    const prevAt = new Map(prevTape.dates.map((day, i) => [day, i]));
    built.dates.forEach((day, i) => {
      const at = prevAt.get(day);
      if (built.sma200[i] == null && at != null && prevTape.sma200[at] != null) built.sma200[i] = prevTape.sma200[at];
    });
  }
  return built;
}, (prev.health && prev.health.tape) || emptyTape);

const out = ({
  meta: { generated: new Date().toISOString(), demo: MOCK, method: METHOD, holidays: nyseHolidays(), source: MOCK ? "MOCK" : (srcTwelve && srcYahoo ? "Yahoo + Twelve Data" : srcTwelve ? "Twelve Data" : "Yahoo Finance (inoffiziell)"), universe: U.length, universeSource: listed.source, universeUs: U.filter((row) => row.market !== "EU").length, universeEu: U.filter((row) => row.market === "EU").length, partial: fails > 0, failed: fails, quoteExtra, quoteMiss, quoteFallback, quoteRoll, quoteSymbols: { fallback: [...fallbackSymbols], roll: [...rollSymbols] }, sectionFallback, sectionKept, providers: { yahoo: srcYahoo, twelve: srcTwelve } },
  changes, history, earnings, quotes, crypto, macro,
  // Eine Liste: ETFs nur mit Kurs, Aktien zusätzlich mit den Setup-Feldern. scan entfällt.
  universe: [...U, ...E].filter((u, i, a) => a.findIndex((x) => x.t === u.t) === i).map((u) => {
    const base = { ticker: u.t, name: u.name, price: r2(u.close, 2), d1: r2(u.r1, 2), w1: r2(u.r5, 2) };
    const setup = scan.find((row) => row.ticker === u.t);
    if (!setup) return base;
    const { ticker, name, close, ...fields } = setup;
    return { ...base, close: base.price, ...fields };
  }),
  regime: {
    score, state, rawState, qqqBelow200, confirmDays: 3, delta: score - dayRef.score, dayRef, components: comps,
    tacticalMap: [{ min: 80, level: "strong-offensive" }, { min: 65, level: "offensive" }, { min: 45, level: "selective" }, { min: 30, level: "defensive" }, { min: 0, level: "risk-off" }],
    stockBreadth: breadth,
    etfBreadth,
    etfVsSpy: etfVsSpy.slice(0, 20),
    etfCount: etfRows.length,
    rspVsSpy
  },
  health: { score: hScore, state: hState, modifiers, mas: { ema10: r2(Q.ema10, 2), ema20: r2(Q.ema20, 2), sma50: r2(Q.sma50, 2), sma200: r2(Q.sma200, 2), distEma10: r2(Q.dist10), distEma20: r2(Q.dist20), atr14: r2(Q.atr, 2), atrExtension: r2(Q.atrExt) }, breadth, series: closes.slice(-120).map((v) => r2(v, 2)), chart, tape },
  narratives, opportunities, screener, momentumMap, martin,
  episodic: scanEpisodic(stockSeries, { earnings: earnings && earnings.map })
});
if (!MOCK) console.log(`Twelve: ${twelveCalls} Abrufe, ${twelveOk} erfolgreich`);
finish(out);

