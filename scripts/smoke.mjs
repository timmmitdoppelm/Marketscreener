// Node-Smoke ohne Abhängigkeiten: npm test  (MOCK-Build, Schema, CSP-/HTML-Checks)
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import crypto from "node:crypto"; import os from "node:os"; import path from "node:path";
import assert from "node:assert/strict";
import { validate } from "./schema.mjs";
import { localAnswer, internetAnswer, MODEL } from "../chat.js";
import { HOL, earlyCloseYmd, expectedLastNyseSession, isExtendedWeek, nextYmd, nyYmd, nyseHolidays } from "./market-session.mjs";
import { weekAlignmentErrors } from "./quote-check.mjs";
import { alignKeptFuture, applyIndexProxy, completeExpectedSession, recoverStaleDaily, twelveClosePlausible } from "./quote-freshness.mjs";
import { fetchYahooChart } from "./yahoo-chart.mjs";
import { buildQuoteGroup } from "./quote-group.mjs";
import { ema, ret, rankRs, coveredPct, meanFinite } from "./indicators.mjs";
import { shellFingerprint } from "./shell-version.mjs";
import { axisDomain, buildMomentumMap, consecutiveSessions, quadrant } from "./momentum-map.mjs";
import { BASIS_LIMIT, FUTURES, appendSessionClose, cashSessionClose, closeOnDate, dropsOpenCashBar, futureQuoteReturns, monthlySymbols, preferFreshQuote, quarterlySymbols, rollInWindow, selectContract } from "./quote-returns.mjs";
import { buildTape } from "./tape.mjs";
import { scanEpisodic } from "./episodic.mjs";
const fail = (m) => { console.error("FAIL:", m); process.exit(1); };
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-smoke-")), tmp = path.join(tempDir, "data.json");
let d;
try {
  execFileSync("node", ["scripts/build-data.mjs"], { env: { ...process.env, MOCK: "1", OUT: tmp }, stdio: "inherit" });
  d = JSON.parse(fs.readFileSync(tmp, "utf8"));
} finally { fs.rmSync(tempDir, { recursive: true, force: true }); }
const errs = validate(d); if (errs.length) fail("Schema: " + errs.join("; "));
if (!d.momentumMap || d.momentumMap.points.length < 5 || d.momentumMap.points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || !p.quadrant)) fail("Momentum-Map fehlt im MOCK-Datenstand");
{
  const closed = new Set(nyseHolidays());
  const sessions = (n, start = "2026-01-05") => {
    const out = [];
    let cursor = start;
    while (out.length < n) {
      const day = new Date(cursor + "T00:00:00Z").getUTCDay();
      if (day !== 0 && day !== 6 && !closed.has(cursor)) out.push(cursor);
      cursor = nextYmd(cursor);
    }
    return out;
  };
  const dates = sessions(80);
  const bars = (closes, used = dates) => closes.map((c, i) => ({ d: used[i], c, h: c, l: c }));
  const spy = bars(Array.from({ length: 80 }, () => 100));
  const steady = bars(Array.from({ length: 80 }, (_, i) => 100 * 1.002 ** i));
  const jumper = bars(Array.from({ length: 80 }, (_, i) => i < 74 ? 100 : 100 * 1.03 ** (i - 73)));
  const map = buildMomentumMap([{ symbol: "STEADY", name: "Stetig", rows: steady }, { symbol: "JUMP", name: "Sprung", rows: jumper }], spy);
  const a = map.points.find((p) => p.symbol === "STEADY");
  const b = map.points.find((p) => p.symbol === "JUMP");
  if (!consecutiveSessions(dates.slice(-6))) fail("Test-Sitzungen sind nicht aufeinanderfolgend");
  if (!a || !b || a.trail.length !== 6 || b.trail.length !== 6) fail("Momentum-Map ohne 5-Tage-Spur");
  if (a.quadrant !== "leading" || quadrant(1, 1) !== "leading" || quadrant(1, -1) !== "improving" || quadrant(-1, 1) !== "weakening" || quadrant(-1, -1) !== "lagging") fail("Quadranten der Momentum-Map");
  if (b.direction !== "rising" || !(b.momentum > 0) || !(a.momentum < 0)) fail("Platzänderung über 5 Sitzungen: " + JSON.stringify({ a: a.momentum, b: b.momentum }));
  if (Math.abs(b.momentum) > 2) fail("Platzänderung darf kein RS-Perzentil sein: " + b.momentum);
  const domain = axisDomain([0, 10]);
  if (domain.min >= 0 || domain.max < 10 || !(domain.step > 0) || !map.xDomain || !(map.xDomain.step > 0)) fail("Achse der Momentum-Map");
  const gapped = dates.filter((day) => day !== dates.at(-3));
  const gapMap = buildMomentumMap([{ symbol: "STEADY", name: "Stetig", rows: steady }], bars(Array.from({ length: gapped.length }, () => 100), gapped));
  const gapPoint = gapMap.points.find((point) => point.symbol === "STEADY");
  if (!gapPoint || gapPoint.trail.length || gapPoint.momentum != null) fail("Lücke in den SPY-Sitzungen darf keinen 5-Tage-Pfeil zeichnen");
  const missingMap = buildMomentumMap([{ symbol: "STEADY", rows: steady.filter((row) => row.d !== dates.at(-1)) }], spy);
  if (missingMap.points.length) fail("Fehlende Schlusskerze darf nicht mit dem Vortag gefüllt werden");
  const tiny = buildMomentumMap([{ symbol: "STEADY", rows: steady.slice(0, 1) }], spy.slice(0, 1));
  if (tiny.points.length || tiny.asOf) fail("Eine Sitzung ergibt keine Map");
}
{
  const dates = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06", "2026-03-09", "2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"];
  const index = dates.map((day, i) => ({ d: day, c: i === dates.length - 1 ? 96 : 100 }));
  const future = [...index, { d: "2026-03-16", c: 105, utc: "2026-03-16" }];
  const aligned = futureQuoteReturns(future, index);
  if (!aligned || aligned.through !== "2026-03-13" || Math.abs(aligned.w1 - aligned.indexWeek) > 0.01) fail("Future-Woche endet nicht am Indexdatum");
  if (Math.abs(aligned.w1 - (96 / 100 - 1) * 100) > 0.01) fail("Future-Woche rechnet die Overnight-Kerze mit");
  if (!aligned.overnight || Math.abs(aligned.overnight.change - (105 / 96 - 1) * 100) > 0.01) fail("Overnight-Move fehlt");
  if (futureQuoteReturns(future, index, { allowOvernight: false }).overnight) fail("Overnight nach einem Rollenwechsel darf nicht gegen den alten Kontrakt rechnen");
  if (dropsOpenCashBar("BTC-USD") || dropsOpenCashBar("ES=F") || dropsOpenCashBar("^N225")) fail("Krypto, Future oder Auslandsindex darf die offene Kassa-Kerze nicht verwerfen");
  if (!dropsOpenCashBar("AAPL") || !dropsOpenCashBar("BRK-B") || !dropsOpenCashBar("BF-B") || !dropsOpenCashBar("^GSPC") || !dropsOpenCashBar("^NDX")) fail("US-Kassa inklusive Klassenkürzel muss die offene Kerze verwerfen");
  const rolled = dates.map((day, i) => ({ d: day, c: i === dates.length - 1 ? 110 : 100 }));
  const oneContract = dates.map((day, i) => ({ d: day, c: i === dates.length - 1 ? 96 : 100 }));
  const sameSession = futureQuoteReturns(rolled, index, { contractRows: oneContract, cashClose: { d: "2026-03-13", c: 96 } });
  if (!sameSession || Math.abs(sameSession.w1 - (96 / 100 - 1) * 100) > 0.01) fail("Future-Woche darf den Rollen-Sprung der fortlaufenden Reihe nicht rechnen");
  const evening = [...oneContract];
  evening[evening.length - 1] = { d: "2026-03-13", c: 99, utc: "2026-03-13" };
  const afterClose = futureQuoteReturns(evening, index, { contractRows: oneContract, cashClose: { d: "2026-03-13", c: 96 } });
  if (!afterClose || !afterClose.overnight || Math.abs(afterClose.overnight.change - (99 / 96 - 1) * 100) > 0.01) fail("Abendkurs gegen den 16:00-Schluss fehlt");
  if (Math.abs(afterClose.w1 - (96 / 100 - 1) * 100) > 0.01) fail("1W muss am 16:00-Schluss enden");
  const symbols = quarterlySymbols("ES=F", "2026-12-17");
  if (!symbols.includes("ESZ26.CME") || !symbols.includes("ESH27.CME")) fail("Quartalskontrakte um den 17.12.2026: " + symbols.join(","));
  if (selectContract(7232, [{ symbol: "ESZ26.CME", close: 7170 }, { symbol: "ESH27.CME", close: 7232 }]) !== "ESH27.CME") fail("Kontrakt muss zur Tageskerze desselben Datums passen");
  if (selectContract(7229, [{ symbol: "ESZ26.CME", close: 7165.5 }, { symbol: "ESH27.CME", close: 7267.75 }]) !== null) fail("Abendkurs darf nicht gegen einen anderen Druck der Tageskerze gematcht werden");
  if (selectContract(7229, [{ symbol: "ESZ26.CME", close: 7165.5 }]) !== null) fail("Der benachbarte Quartalskontrakt darf nicht als Treffer gelten");
  const december = dates.map((day, i) => ({ d: day, c: i === dates.length - 1 ? 100 : 100 }));
  const march = dates.map((day, i) => ({ d: day, c: i === dates.length - 1 ? 110 : 200 }));
  if (!rollInWindow(rolled, [{ symbol: "ESZ26.CME", rows: december }, { symbol: "ESH27.CME", rows: march }], dates.at(-6), dates.at(-1))) fail("Rollenwechsel in der Woche fehlt");
  if (rollInWindow(oneContract, [{ symbol: "ESH27.CME", rows: oneContract }], dates.at(-6), dates.at(-1))) fail("Gleicher Kontrakt ist kein Rollenwechsel");
  const rolledWeek = futureQuoteReturns(rolled, index, { rollWeek: true, basis: "continuous" });
  if (!rolledWeek || rolledWeek.w1 != null || rolledWeek.basis !== "continuous") fail("Rollwoche der fortlaufenden Reihe darf keine 1W ausweisen");
  const dailyAsia = [{ d: "2026-12-15", utc: "2026-12-16", c: 58033 }];
  const hourlyAsia = [{ d: "2026-12-17", utc: "2026-12-17", c: 59000, o: 58100, ts: 1 }, { d: "2026-12-17", utc: "2026-12-17", c: 59766, o: 59000, ts: 2 }];
  const filledAsia = appendSessionClose(dailyAsia, hourlyAsia, Date.parse("2026-12-18T00:00:00Z"));
  const sessionDate = nyYmd(new Date("2026-12-17T00:00:00Z"));
  if (filledAsia.length !== 2 || filledAsia.at(-1).c !== 59766 || filledAsia.at(-1).utc !== "2026-12-17" || filledAsia.at(-1).d !== sessionDate) fail("Fehlender Tagesschluss muss die Datumskonvention der Tageskerze tragen: " + JSON.stringify(filledAsia.at(-1)));
  if (appendSessionClose(filledAsia, hourlyAsia, Date.parse("2026-12-18T00:00:00Z")) !== filledAsia) fail("Vorhandener Tagesschluss darf nicht doppelt angehängt werden");
  const openHour = [{ utc: "2026-12-17", c: 59000, ts: Date.parse("2026-12-17T06:30:00Z") / 1000 }];
  if (appendSessionClose(dailyAsia, openHour, Date.parse("2026-12-17T07:00:00Z")) !== dailyAsia) fail("Laufende Sitzung darf kein Schluss sein");
  const hourly = [{ ts: Date.parse("2026-12-16T20:00:00Z") / 1000, c: 96 }, { ts: Date.parse("2026-12-16T21:00:00Z") / 1000, c: 99 }];
  if (cashSessionClose(hourly, "2026-12-16") !== 96) fail("Kassa-Schluss ist die 15:00-ET-Stunde");
  const half = [{ ts: Date.parse("2026-12-24T17:00:00Z") / 1000, c: 50 }, { ts: Date.parse("2026-12-24T20:00:00Z") / 1000, c: 55 }];
  if (!earlyCloseYmd("2026-12-24") || earlyCloseYmd("2026-12-25") || earlyCloseYmd("2027-12-24") || !earlyCloseYmd("2026-11-27")) fail("Halbtage: Heiligabend und Black Friday");
  if (earlyCloseYmd("2026-07-02") || earlyCloseYmd("2027-07-02") || earlyCloseYmd("2022-07-01") || earlyCloseYmd("2026-07-03") || !earlyCloseYmd("2025-07-03") || !earlyCloseYmd("2028-07-03")) fail("4. Juli: Halbtag nur am 3. Juli, wenn der 4. Juli auch ein Werktag ist");
  if (cashSessionClose(half, "2026-12-24") !== 50) fail("Halbtag endet um 13:00 ET");
  const julyFull = [{ ts: Date.parse("2026-07-02T16:00:00Z") / 1000, c: 12 }, { ts: Date.parse("2026-07-02T19:00:00Z") / 1000, c: 16 }];
  if (cashSessionClose(julyFull, "2026-07-02") !== 16) fail("2.7.2026 ist ein voller Handelstag, Schluss 16:00 ET");
  const oilDates = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
  const oil = oilDates.map((day, i) => ({ d: day, c: i === oilDates.length - 1 ? 80.64 : 81.51 }));
  const january = oilDates.map((day, i) => ({ d: day, c: i === oilDates.length - 1 ? 81.23 : 81.51 }));
  const february = oilDates.map((day, i) => ({ d: day, c: i === oilDates.length - 1 ? 80.64 : 80.91 }));
  const oilContracts = [{ symbol: "CLF27.NYM", rows: january }, { symbol: "CLG27.NYM", rows: february }];
  if (monthlySymbols("CL=F", "2026-12-18").join() !== "CLF27.NYM,CLG27.NYM") fail("Öl-Kontrakte am 18.12.2026: " + monthlySymbols("CL=F", "2026-12-18").join(","));
  if (!rollInWindow(oil, oilContracts, oilDates[0], oilDates.at(-1)) || !rollInWindow(oil, oilContracts, oilDates.at(-2), oilDates.at(-1))) fail("Öl-Rollenwechsel am letzten Tag fehlt");
  if (rollInWindow(oil.slice(0, -1), oilContracts, oilDates[0], oilDates.at(-2))) fail("Öl vor dem Rollenwechsel darf keine Rollwoche sein");
  if (closeOnDate(oneContract, "2026-03-13") !== 96) fail("Tagesschluss muss das Datum treffen");
  const stale = preferFreshQuote({ symbol: "^N225", price: 58033, asOf: "2026-12-16" }, { symbol: "^N225", price: 59766, asOf: "2026-12-17" });
  if (!stale.kept || stale.row.price !== 59766) fail("Älteres asOf darf einen neueren Asien-Kurs nicht überschreiben");
  if (preferFreshQuote({ symbol: "^N225", price: 59000, asOf: "2026-12-18" }, { symbol: "^N225", price: 59766, asOf: "2026-12-17" }).kept) fail("Neueres asOf muss den Kurs ersetzen");
  const keptDaily = preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly" },
    { symbol: "^GSPC", price: 7349.16, asOf: "2026-12-22", closeSrc: "daily" },
  );
  if (!keptDaily.kept || keptDaily.row.price !== 7349.16) fail("Stundenschluss darf einen Tagesschluss am selben Datum nicht ersetzen");
  const keptTwelve = preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly" },
    { symbol: "^GSPC", price: 7315.88, asOf: "2026-12-22", closeSrc: "twelve" },
  );
  if (!keptTwelve.kept || keptTwelve.row.price !== 7315.88) fail("Stundenschluss darf einen Twelve-Schluss am selben Datum nicht ersetzen");
  if (preferFreshQuote(
    { symbol: "^GSPC", price: 7349.16, asOf: "2026-12-22", closeSrc: "daily" },
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly" },
  ).kept) fail("Ein späterer Tagesschluss muss den Stundenwert ersetzen");
  const storedHourly = { symbol: "^GSPC", price: 7315.88, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T20:30:00.000Z" };
  const laterHourly = preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T21:00:00.000Z" },
    storedHourly,
  );
  if (laterHourly.kept || laterHourly.row.price !== 7318.07) fail("Ein späterer Stundenschluss muss den gespeicherten Stundenschluss ersetzen");
  const sameHourly = preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T20:30:00.000Z" },
    storedHourly,
  );
  if (!sameHourly.kept || sameHourly.row.price !== 7315.88) fail("Gleicher closeAt darf den gespeicherten Stundenschluss nicht ersetzen");
  const earlierHourly = preferFreshQuote(
    { symbol: "^GSPC", price: 7310, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T19:30:00.000Z" },
    storedHourly,
  );
  if (!earlierHourly.kept || earlierHourly.row.price !== 7315.88) fail("Früherer closeAt darf den gespeicherten Stundenschluss nicht ersetzen");
  const legacyHourly = preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T21:00:00.000Z" },
    { symbol: "^GSPC", price: 7300, asOf: "2026-12-22" },
  );
  if (legacyHourly.kept || legacyHourly.row.price !== 7318.07) fail("Zeile ohne closeSrc muss ersetzbar bleiben");
  const keptHourly = preferFreshQuote(
    { symbol: "^GSPC", price: 7400, asOf: "2026-12-22", closeSrc: "proxy", proxy: "SPY" },
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T21:00:00.000Z" },
  );
  if (!keptHourly.kept || keptHourly.row.price !== 7318.07) fail("Ein Proxy darf einen Stundenschluss am selben Datum nicht ersetzen");
  if (preferFreshQuote(
    { symbol: "^GSPC", price: 7318.07, asOf: "2026-12-22", closeSrc: "hourly", closeAt: "2026-12-22T21:00:00.000Z" },
    { symbol: "^GSPC", price: 7400, asOf: "2026-12-22", closeSrc: "proxy", proxy: "SPY" },
  ).kept) fail("Ein Stundenschluss muss den Proxy derselben Sitzung ersetzen");
}
{
  const stale = { rows: [{ d: "2026-12-17", c: 7000 }, { d: "2026-12-18", c: 7000 }, { d: "2026-12-21", c: 7000 }] };
  const proxied = applyIndexProxy(stale, [{ d: "2026-12-17", c: 100 }, { d: "2026-12-18", c: 100 }, { d: "2026-12-21", c: 100 }, { d: "2026-12-22", c: 101 }], "2026-12-22", "SPY");
  const proxyBar = proxied && proxied.rows.at(-1);
  if (!proxied || proxied.closeSrc !== "proxy" || proxied.proxy !== "SPY" || !proxyBar || proxyBar.d !== "2026-12-22" || Math.abs(proxyBar.c - 7070) > 1e-6) fail("Fehlender Indexschluss muss als SPY-Proxy gekennzeichnet werden");
  if (proxyBar.h !== 7070 || proxyBar.l !== 7000 || proxyBar.v !== 0) fail("Proxy-Kerze muss Hoch und Tief aus Vortag und Schluss setzen und Volumen 0 behalten");
  if (applyIndexProxy(stale, [{ d: "2026-12-17", c: 100 }, { d: "2026-12-18", c: 100 }, { d: "2026-12-21", c: 100 }], "2026-12-22", "SPY") !== stale) fail("Ohne ETF-Schluss darf kein Proxy entstehen");
  const flatIndex = { rows: [
    { d: "2026-12-16", c: 7000 }, { d: "2026-12-17", c: 7000 }, { d: "2026-12-18", c: 7000 }, { d: "2026-12-21", c: 7000 },
  ] };
  const exDivRaw = applyIndexProxy(flatIndex, [
    { d: "2026-12-16", c: 100 }, { d: "2026-12-17", c: 100 }, { d: "2026-12-18", c: 100 }, { d: "2026-12-21", c: 100 },
    { d: "2026-12-22", c: 99.7, exDiv: true },
  ], "2026-12-22", "SPY");
  if (exDivRaw !== flatIndex) fail("Ex-Dividende ohne bereinigten Schluss darf keinen Proxy setzen");
  const exDivAdj = applyIndexProxy(flatIndex, [
    { d: "2026-12-16", c: 100, ac: 99.7 }, { d: "2026-12-17", c: 100, ac: 99.7 }, { d: "2026-12-18", c: 100, ac: 99.7 }, { d: "2026-12-21", c: 100, ac: 99.7 },
    { d: "2026-12-22", c: 99.7, ac: 99.7, exDiv: true },
  ], "2026-12-22", "SPY");
  if (!exDivAdj || exDivAdj === flatIndex || Math.abs(exDivAdj.rows.at(-1).c - 7000) > 1e-6) fail("Ex-Dividende mit bereinigtem Schluss muss den unveränderten Indexstand behalten");
  const crashIndex = { rows: [
    { d: "2026-12-16", c: 10000 }, { d: "2026-12-17", c: 10000 }, { d: "2026-12-18", c: 9400 }, { d: "2026-12-21", c: 9400 },
  ] };
  const crash = applyIndexProxy(crashIndex, [
    { d: "2026-12-16", c: 100 }, { d: "2026-12-17", c: 100 }, { d: "2026-12-18", c: 94 }, { d: "2026-12-21", c: 94 },
    { d: "2026-12-22", c: 88.36 },
  ], "2026-12-22", "SPY");
  if (!crash || crash === crashIndex || crash.closeSrc !== "proxy" || Math.abs(crash.rows.at(-1).c - 8836) > 1e-6) fail("Ein gemeinsamer −6-%-Tag muss einen Proxy erlauben");
  const diverged = applyIndexProxy(crashIndex, [
    { d: "2026-12-16", c: 100 }, { d: "2026-12-17", c: 100 }, { d: "2026-12-18", c: 100 }, { d: "2026-12-21", c: 100 },
    { d: "2026-12-22", c: 101 },
  ], "2026-12-22", "SPY");
  if (diverged !== crashIndex) fail("Läuft der ETF an den gemeinsamen Tagen auseinander, darf kein Proxy entstehen");
  if (twelveClosePlausible(44.07, [18000])) fail("Ein Twelve-Schluss von 44,07 darf gegen 18000 nicht plausibel sein");
  if (!twelveClosePlausible(18000, [18100, 17900])) fail("Ein Twelve-Schluss nahe am Vorstand muss plausibel bleiben");
}
{
  const days = [];
  for (let i = 0; i < 32; i++) days.push(new Date(Date.UTC(2026, 10, 20 + i, 14, 30)));
  const ex = Date.parse("2026-12-18T13:30:00Z") / 1000;
  const stamps = days.map((day) => Math.floor(day.getTime() / 1000));
  const closes = stamps.map((_, i) => 100 + i);
  const payload = { chart: { result: [{
    meta: { shortName: "SPY" },
    timestamp: stamps,
    indicators: {
      quote: [{ open: closes, high: closes.map((v) => v + 1), low: closes.map((v) => v - 1), close: closes, volume: closes.map(() => 1000) }],
      adjclose: [{ adjclose: closes.map((v, i) => (nyYmd(days[i]) === "2026-12-18" ? v - 0.4 : v)) }],
    },
    events: { dividends: { [String(ex)]: { amount: 1.2, date: ex } } },
  }] } };
  const parsed = await fetchYahooChart("SPY", "1y", "1d", async () => ({ ok: true, json: async () => payload }));
  const exRow = parsed && parsed.rows.find((row) => row.d === "2026-12-18");
  if (!exRow || exRow.exDiv !== true || !(exRow.ac > 0) || Math.abs(exRow.ac - (exRow.c - 0.4)) > 1e-9) fail("Ex-Tag 13:30 UTC muss exDiv und adjclose am Handelstag 2026-12-18 tragen");
  if (parsed.rows.some((row) => row.d !== "2026-12-18" && row.exDiv)) fail("exDiv darf nur am Handelstag der Dividende stehen");
}
{
  const dates = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
  const up = dates.map((day, i) => ({ d: day, o: 100 + i, h: 100 + i, l: 100 + i, c: 100 + i }));
  const flat = dates.map((day) => ({ d: day, o: 50, h: 50, l: 50, c: 50 }));
  const tape = buildTape([{ t: "UP", rows: up }, { t: "FLAT", rows: flat }], [], dates);
  if (tape.hl[19] !== 0 || tape.hl[20] !== 1 || tape.hl.at(-1) !== 1) fail("20-Tage-Hoch/Tief: " + tape.hl.slice(18, 22).join(","));
  const surge = Array.from({ length: 10 }, (_, n) => ({
    t: "S" + n,
    rows: dates.map((day, i) => {
      const price = i < 31 ? 50 : 50 + (i - 30);
      return { d: day, o: price, h: price, l: price, c: price };
    })
  }));
  const wide = buildTape(surge, [], dates);
  if (wide.mco[37] != null || !(wide.mco[38] > 1)) fail("Universum-McClellan nach dem Breiten-Schub: " + wide.mco[38]);
}
if (!Number.isFinite(d.regime.score)) fail("regime.score fehlt");
{
  const scored = (d.regime.components || []).filter((c) => c.name !== "ETF-Breadth");
  const avg = Math.round(scored.reduce((s, c) => s + c.value, 0) / scored.length);
  if (d.regime.score !== avg) fail(`Regime-Score ${d.regime.score} zählt ETF-Breadth doppelt (erwartet ${avg})`);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(nyYmd())) fail("NY-Datum ist kein YYYY-MM-DD");
if (isExtendedWeek(new Date("2026-12-19T17:00:00Z"))) fail("Samstag darf nicht als Handel gelten");
if (!isExtendedWeek(new Date("2026-12-18T20:00:00Z"))) fail("Freitag 15:00 ET sollte offen sein");
if (isExtendedWeek(new Date("2026-12-19T01:30:00Z"))) fail("Freitag 20:30 ET muss zu sein");
if (isExtendedWeek(new Date("2026-12-20T16:00:00Z"))) fail("Sonntagvormittag muss zu sein");
if (!isExtendedWeek(new Date("2026-12-21T02:30:00Z"))) fail("Sonntag 21:30 ET Overnight muss offen sein");
if (isExtendedWeek(new Date("2026-12-25T15:00:00-05:00"))) fail("Weihnachten muss zu sein");
if (!isExtendedWeek(new Date("2026-12-17T20:30:00-05:00"))) fail("Pause Do 20:30 ET bleibt Handelswoche");
if (!nyseHolidays().includes("2027-03-26") || nyseHolidays().includes("2027-04-02")) fail("Karfreitag 2027 ist der 26.03.");
if (!nyseHolidays().includes("2027-06-18") || nyseHolidays().includes("2027-06-19")) fail("Juneteenth 2027 wird am Freitag davor beobachtet");
if (isExtendedWeek(new Date("2027-03-26T19:00:00Z"))) fail("Karfreitag muss zu sein");
if (!isExtendedWeek(new Date("2027-04-02T19:00:00Z"))) fail("2. April 2027 ist ein normaler Freitag");
if (isExtendedWeek(new Date("2027-01-18T03:30:00Z"))) fail("Sonntagabend vor MLK Monday muss zu sein");
if (isExtendedWeek(new Date("2027-03-26T02:00:00Z"))) fail("Donnerstagabend vor Karfreitag muss zu sein");
if (nyseHolidays().includes("2027-12-31")) fail("Neujahr an einem Samstag wird nicht auf den Freitag vorgezogen");
if (!nyseHolidays().includes("2027-12-24")) fail("Weihnachten 2027 wird am Freitag beobachtet");
if (!isExtendedWeek(new Date("2027-12-31T20:00:00Z"))) fail("31.12.2027 ist ein normaler Freitag");
{
  const seed = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const expected = 11 * (2 / 11) + 5.5 * (9 / 11);
  if (Math.abs(ema(seed, 10) - expected) > 1e-9) fail("EMA startet nicht mit dem SMA");
  if (ema(seed, 12) !== null) fail("EMA ohne genug Kurse muss leer sein");
  if (Math.abs(ret([100, 110], 1) - 10) > 1e-9 || ret([100], 1) !== null) fail("Rendite bei kurzer Historie");
  const tied = rankRs([{ t: "B", perf: 1 }, { t: "A", perf: 1 }, { t: "C", perf: 3 }, { t: "D", perf: null }]);
  if (tied.find((row) => row.t === "A").rs !== 50 || tied.find((row) => row.t === "C").rs !== 100 || tied.find((row) => row.t === "D").rs !== null) fail("RS-Rang bei Gleichstand");
  if (coveredPct([{ ok: false }, { sma: 1, ok: true }, { sma: 1, ok: false }], (row) => row.sma != null, (row) => row.ok) !== 50) fail("Breadth zählt fehlende Durchschnitte mit");
}
for (const k of ["narratives", "opportunities", "screener", "universe"]) if (!Array.isArray(d[k])) fail(k + " kein Array");
const setups = d.universe.filter((row) => row.adr != null || row.perf6m != null);
if (setups.length < 60 || setups.some((row) => !("adr" in row) || !("dv" in row) || !("perf6m" in row) || typeof row.stack !== "boolean" || row.price == null)) fail("Universum ohne ADR, Umsatz, 6M oder EMA-Stapel");
if (d.meta.universe < 400 || !d.universe.some((row) => row.market === "EU") || !setups.some((row) => row.ema9 != null && row.perfFromLow != null && row.marketCap != null)) fail("Universum, Setups oder Fundamentaldaten fehlen");
if (!d.opportunities.some((row) => row.quality === "Laggard")) fail("Laggards fehlen in den Opportunities");
if (!d.crypto || !Array.isArray(d.crypto.coins) || d.crypto.coins.length < 30) fail("Krypto-Screener fehlt");
if (!d.crypto.desk || !Array.isArray(d.crypto.desk.assets) || d.crypto.desk.assets.length < 12 || d.crypto.desk.capExBtc == null) fail("Krypto-Desk fehlt");
if (!d.crypto.desk.brief || typeof d.crypto.desk.brief.summary !== "string" || !d.crypto.desk.brief.summary.includes("Keine Anlageberatung") || !Array.isArray(d.crypto.desk.brief.news) || d.crypto.desk.brief.breadth.length < 4) fail("Krypto-Lage fehlt");
if (!d.crypto.desk.brief.onchain || !d.crypto.desk.brief.summary.includes("MVRV") || !Array.isArray(d.crypto.desk.brief.onchain.gaps) || d.crypto.desk.brief.onchain.gaps.length < 3) fail("Krypto-On-Chain fehlt");
{
  const { parseFlowCsv, buildBriefText, weeklyMacd } = await import("./crypto-brief.mjs");
  const weeks = weeklyMacd(Array.from({ length: 280 }, (_, i) => ({ d: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), v: 40000 + i * 15 })));
  if (!weeks || weeks.macd == null || weeks.signal == null) fail("Wochen-MACD fehlt");
  const parsed = parseFlowCsv("date,IBIT_usd,net_usd\n2026-12-18,18600000,12600000\n2026-12-29,-14100000,-12700000\n");
  if (parsed.length !== 2 || parsed[0].d !== "2026-12-18" || parsed[0].v !== 12.6 || parsed[1].v !== -12.7) fail("ETF-Zeile falsch gelesen: " + JSON.stringify(parsed));
  const text = buildBriefText({ breadth: [{ symbol: "BTC", perf7: -1.2 }], flows: { btc: { week: -902.4 }, eth: { week: 47.7 } }, liquidations: [{ symbol: "BTC", longUsd: 1, shortUsd: 2 }], openInterest: [{ symbol: "BTC", change7: -3 }], fear: { value: 12, label: "Extreme Fear" } });
  if (!text.includes("Bitcoin") || !text.includes("Keine Anlageberatung") || !text.includes("Short-Seite")) fail("Krypto-Lage-Text fehlt: " + text);
}
if (!d.macro || !Array.isArray(d.macro.tiles) || d.macro.tiles.length < 4 || !d.macro.summary) fail("Marktlage fehlt");
if (!["Indextrend", "VIX", "Kredit"].every((name) => (d.regime.components || []).some((c) => c.name === name))) fail("Regime ohne Indextrend, VIX oder Kredit");
if (d.regime.confirmDays !== 3) fail("Regime ohne Bestätigungstage");
if (!d.martin || !d.martin.etfs.length || !d.martin.mega.length) fail("martin-Board leer");
if (typeof d.meta.partial !== "boolean") fail("meta.partial fehlt");
if (!Array.isArray(d.history) || d.history.length < 60) fail("history zu kurz: " + (d.history && d.history.length));
{
  const dates = d.history.map((h) => h.date);
  if (dates.some((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x))) fail("history-Datum ungültig");
  if (dates.some((x, i) => i && x <= dates[i - 1])) fail("history nicht streng sortiert");
  if (dates.at(-1) !== nyYmd()) fail("letzter history-Punkt ist nicht heute (NY): " + dates.at(-1));
  if (d.history.some((h) => !Number.isFinite(h.regime) || h.regime < 0 || h.regime > 100)) fail("history regime außerhalb 0–100");
  assert.equal(d.history.at(-1).source, "live");
  assert.equal(d.history.at(-1).health, d.health.score);
  assert.equal(d.history[0].source, "backfill");
  assert.equal(d.history[0].health, null, "Fehlende SMA200 ist kein Negativsignal");
  assert.ok(d.history.slice(0, -1).some((h) => Number.isFinite(h.health)), "1y reicht für jüngere Nachrechnungen");
}
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-history-"));
  const output = path.join(dir, "data.json"), requests = path.join(dir, "requests");
  const legacy = { date: "2026-09-01", source: "backfill", regime: 51, health: null, state: "SELEKTIV", breadth: 46, etfBreadth: 37, topTheme: "Biotech", topThemeStr: 94 };
  const unknown = { ...legacy, date: "2026-09-02", health: 99 };
  delete unknown.source;
  const knownLive = { ...legacy, date: "2026-09-03", source: "live", method: 3 };
  const complete = { ...legacy, date: "2026-09-04", health: 0, method: 3 };
  const archived = { date: "2026-12-14", regime: 28, health: 11, state: "RISK OFF", breadth: 29, etfBreadth: 12, topTheme: "Biotech", topThemeStr: 88 };
  const seed = { history: [legacy, unknown, knownLive, complete, archived] };
  const run = (coverage, previous) => {
    fs.writeFileSync(output, JSON.stringify(previous)); fs.writeFileSync(requests, "");
    execFileSync(process.execPath, ["--import", path.resolve("tests/history-provider-mock.mjs"), path.resolve("scripts/build-data.mjs")], {
      cwd: dir, env: { ...process.env, MOCK: "0", OUT: output, TWELVE_DATA_KEY: "mock", FINNHUB_KEY: "", HISTORY_COVERAGE: coverage, HISTORY_REQUESTS: requests }
    });
    const data = JSON.parse(fs.readFileSync(output, "utf8"));
    assert.deepEqual(validate(data), []);
    return { data, calls: fs.readFileSync(requests, "utf8").trim().split("\n"), on: (date) => data.history.find((h) => h.date === date) };
  };
  try {
    const stocks = Array.from({ length: 12 }, (_, i) => `S${String(i + 1).padStart(2, "0")}`);
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ themes: { X: stocks }, mega: [], etfThemes: {}, regimeEtfs: [] }));
    const full = run("full", seed);
    assert.equal(full.data.history.length, 90);
    assert.ok(!full.data.history.some((point) => point.date === "2026-12-15"), "Offene Sitzung bekommt keinen History-Punkt");
    assert.equal(full.on(legacy.date).method, 3, "Alte Live- und Backfill-Punkte werden einmal neu berechnet");
    assert.equal(full.on(legacy.date).source, "backfill");
    assert.equal(full.on(legacy.date).health, 100);
    assert.notEqual(full.on(legacy.date).regime, legacy.regime);
    assert.deepEqual(full.on(unknown.date), unknown, "Unmarkierte Werte bleiben stehen");
    assert.deepEqual(full.on(knownLive.date), knownLive, "Keine Nachrechnung eines Live-Punkts, auch ohne Health");
    assert.deepEqual(full.on(complete.date), complete, "Keine Nachrechnung eines abgeschlossenen Backfills, auch bei Health 0");
    assert.deepEqual(full.on(archived.date), archived, "Live-Punkt bleibt auch ohne entsprechende QQQ-Kerze erhalten");
    assert.equal(full.calls.filter((c) => c === "yahoo QQQ long").length, 1);
    assert.ok(full.calls.includes("twelve QQQ long"), "Kurze Yahoo-Antwort löst Twelve-Warmup aus");
    assert.ok(full.calls.includes("yahoo S02 long"));
    assert.ok(!full.calls.includes("twelve S02 long"), "Gesättigter Yahoo-Warmup braucht keinen Fallback");

    const partial = run("partial", seed);
    assert.equal(partial.on(legacy.date).method, 3);
    assert.equal(partial.on(legacy.date).health, null);
    assert.deepEqual(partial.on(legacy.date).healthBreadth, { sma50: 11, sma200: 8, total: 12 });
    assert.ok(partial.calls.includes("twelve S10 long"));
    assert.deepEqual(partial.data.health, full.data.health, "Warmup ändert keine 1y-Live-Metrik");
    assert.deepEqual(partial.data.regime, full.data.regime);
    assert.deepEqual(partial.data.meta.providers, full.data.meta.providers, "Warmup ist kein Live-Provider-Abruf");
    assert.equal(partial.data.meta.partial, false, "Warmup-Lücken werden in der Historie ausgewiesen");
    const noQQQ = run("no-qqq", seed);
    assert.equal(noQQQ.on(legacy.date).health, null, "Ohne QQQ-SMA200 kein historischer Health-Score");
    assert.ok(!noQQQ.calls.includes("yahoo S02 long"), "Kein unnötiger Aktien-Warmup für Tage ohne QQQ-Abdeckung");
    assert.equal(run("full", partial.data).on(legacy.date).health, 100, "Fehlende Backfill-Werte können nachträglich vervollständigt werden");
    const settled = run("full", full.data);
    assert.deepEqual(settled.calls.filter((c) => c.endsWith(" long")), ["yahoo QQQ long"], "Vollständige Historie braucht nur die QQQ-Kursreihe für den Chart");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
if (!Array.isArray(d.universe) || !d.universe.length || d.universe.some((u) => u.price == null || u.d1 == null)) fail("universe-Kurse fehlen");
const html = fs.readFileSync("index.html", "utf8"), app = fs.readFileSync("app.js", "utf8");
{
  const holJs = [...app.match(/const HOL = \[([\s\S]*?)\];/)[1].matchAll(/"(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
  if (holJs.join() !== [...HOL].join()) fail("Feiertage in app.js und scripts/market-session.mjs weichen ab");
}
if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) fail("Inline-<script> in index.html (CSP)");
if (/\son[a-z]+\s*=\s*"/.test(html)) fail("Inline-Eventhandler in index.html (CSP)");
if (/\beval\(|new Function\(|document\.write\(/.test(app)) fail("eval/new Function/document.write in app.js");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1], hash = "sha256-" + crypto.createHash("sha256").update(css).digest("base64");
if (!html.includes(`'${hash}'`)) fail("CSP-Hash veraltet → node scripts/csp-hash.mjs");
const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
if (/script-src[^;]*unsafe-inline/.test(csp) || /style-src 'self'[^;]*unsafe-inline/.test(csp)) fail("unsafe-inline in script-src/style-src");
if (!csp.includes("script-src 'self';") || /script-src 'self' https/.test(csp)) fail("script-src muss nur self sein");
if (/corsproxy|allorigins|tv\.js|s3\.tradingview/.test(app + "\n" + html)) fail("Proxy oder tv.js noch referenziert");
for (const f of ["manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js", "chat.js", "playbooks.css", "playbooks.js", "playbook-martin.html", "playbook-qulla.html", "playbook-gcr.html"]) if (!fs.existsSync(f)) fail("Datei fehlt: " + f);
if (html.includes('<details class="play-long"') || html.includes('id="mlStats"') || !html.includes('playbook-martin.html') || !fs.readFileSync("playbook-martin.html", "utf8").includes('id="mlStats"')) fail("Playbook-Texte sind nicht ausgelagert");
const chat = fs.readFileSync("chat.js", "utf8");
if (/innerHTML|insertAdjacentHTML|document\.write|eval\(/.test(chat)) fail("chat.js darf kein HTML einsetzen");
if (!csp.includes("https://generativelanguage.googleapis.com")) fail("CSP erlaubt Gemini nicht");
if (/wikipedia\.org/.test(csp + "\n" + chat)) fail("Wikipedia ist noch verdrahtet");
const sw = fs.readFileSync("sw.js", "utf8");
const shell = (sw.match(/SHELL = \[([^\]]+)\]/) || [])[1] || "";
const swVersion = (sw.match(/const V = "(pulse-(?:v\d+|[0-9a-f]{8}))"/) || [])[1];
const expectedShell = shellFingerprint();
if (swVersion !== expectedShell) fail("Shell-Version " + swVersion + " passt nicht zum Datei-Hash " + expectedShell + " → node scripts/shell-version.mjs");
if (!shell.includes("chat.js?v=")) fail("chat.js fehlt im Service-Worker-Precache");
if (!html.includes("app.js?v=" + swVersion)) fail("app.js ist nicht an die Service-Worker-Version gebunden");
if (!app.includes('const SHELL_V = "' + swVersion + '"')) fail("chat.js ist nicht an die Service-Worker-Version gebunden");
if (!app.includes("function offerReload(") || !app.includes('bar.id = "updateReady"') || !app.includes('button.textContent = "Neu laden"') || /pulse-update"\)\s*toast\(/.test(app) || !html.includes(".update-ready")) fail("Update-Hinweis muss stehen bleiben, bis Neu laden bedient wird");
if (!sw.includes("DATA_WAIT_MS = 3500") || !sw.includes('cache: "reload"') || !sw.includes('cache: "no-cache"') || !sw.includes("response.clone()")) fail("Service Worker ohne Netzfrist, Klon oder Revalidate");
if (!fs.readFileSync("scripts/build-data.mjs", "utf8").includes("AbortSignal.timeout(FETCH_MS)")) fail("Build-Abrufe ohne Timeout");
if (meanFinite([]) !== null || meanFinite([null, "nein"]) !== null || meanFinite([1, 3]) !== 2) fail("Leerer Durchschnitt muss null sein");
if (!html.includes('name="referrer" content="no-referrer"') || !html.includes("img-src 'self' data:;")) fail("Referrer oder img-src ist offen");
if (!html.includes('data-scr-tab="episodic"') || !html.includes("scrPanelEpisodic")) fail("Episodic-Pivot-Tab fehlt");
{
  const flat = (close, volume = 1e6) => ({ o: close, h: close * 1.04, l: close * 0.96, c: close, v: volume });
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push({ d: `2024-01-${String(i + 1).padStart(2, "0")}`, ...flat(100) });
  rows[25] = { d: rows[25].d, o: 112, h: 118, l: 110, c: 115, v: 3e6 };
  for (let i = 26; i < 40; i++) rows[i] = { d: rows[i].d, o: 118 + (i - 26), h: 130 + (i - 26), l: 117, c: 120 + (i - 26) * 2, v: 1e6 };
  const report = scanEpisodic([{ t: "TEST", name: "Test", theme: "Demo", rows }], { earnings: { TEST: { date: "2024-01-26" } } });
  const trade = report.backtest.video.n === 1 && report.samples[0];
  if (!trade || trade.r !== 2.4 || trade.reason !== "zeit" || !report.recent.some((row) => row.earnings)) fail("EP-Backtest (Gewinner) ist falsch: " + JSON.stringify(report.backtest));
  if (report.backtest.costR !== 0.1 || report.backtest.survivorsOnly !== true) fail("EP-Backtest ohne Kosten oder ohne Hinweis auf überlebende Titel");
  if (report.backtest.qulla.n !== 1) fail("Qulla-Filter muss den Gewinner behalten");
  const stopped = rows.map((row) => ({ ...row }));
  stopped[26] = { d: stopped[26].d, o: 118, h: 119, l: 100, c: 101, v: 1e6 };
  for (let i = 27; i < stopped.length; i++) stopped[i] = { d: stopped[i].d, ...flat(101) };
  const loss = scanEpisodic([{ t: "TEST", rows: stopped }]);
  if (loss.backtest.video.n !== 1 || loss.samples[0].r !== -1.1) fail("EP-Stop muss −1R plus 0,1R Kosten sein");
  const gapped = stopped.map((row) => ({ ...row }));
  gapped[26] = { d: gapped[26].d, o: 100, h: 119, l: 99, c: 101, v: 1e6 };
  const through = scanEpisodic([{ t: "TEST", rows: gapped }]);
  if (!(through.samples[0] && through.samples[0].r < -1)) fail("Gap durch den Stop muss schlechter als −1R sein");
  if (scanEpisodic([{ t: "TEST", rows: rows.slice(0, 30) }]).backtest.video.n !== 0) fail("Unvollständige Haltedauer darf kein geschlossener Trade sein");
  const small = rows.map((row) => ({ ...row }));
  small[25] = { ...small[25], o: 105 };
  if (scanEpisodic([{ t: "TEST", rows: small }]).backtest.video.n !== 0) fail("Gap unter 10 % darf kein Trade sein");
}
if (!d.episodic || !d.episodic.backtest || !d.episodic.backtest.video) fail("MOCK-Datenlauf ohne Episodic-Backtest");
if (!Array.isArray(d.meta.holidays) || d.meta.holidays.join() !== [...HOL].join()) fail("Feiertage im Datenstand weichen vom Generator ab");
if (d.meta.method !== 3 || d.history.at(-1).method !== 3) fail("Datenstand ohne Berechnungsmethode");
if (![d.meta.quoteExtra, d.meta.quoteMiss, d.meta.quoteFallback, d.meta.quoteRoll, d.meta.sectionFallback].every((n) => Number.isInteger(n) && n >= 0)) fail("Quote-Zähler fehlen im MOCK-Datenstand");
if (!Array.isArray(d.meta.sectionKept)) fail("sectionKept fehlt im MOCK-Datenstand");
if (!d.meta.quoteSymbols || !Array.isArray(d.meta.quoteSymbols.fallback) || !Array.isArray(d.meta.quoteSymbols.roll)) fail("quoteSymbols fehlt im MOCK-Datenstand");
if (nextYmd(null) !== null || nextYmd(31) !== null) fail("nextYmd muss bei Müll null liefern");
if (!axisDomain(null) || axisDomain("nein").min !== -5) fail("axisDomain muss ohne Array eine Skala liefern");
const blankTape = buildTape(null, null, null, null);
if (!blankTape || !Array.isArray(blankTape.dates) || blankTape.dates.length !== 0) fail("buildTape muss ohne Arrays eine leere Reihe liefern");
{
  const src = fs.readFileSync("app.js", "utf8");
  const body = src.match(/function rangeStart\(dates, range\) \{[\s\S]*?\n  \}/);
  if (!body) fail("rangeStart fehlt");
  const rangeStart = eval("(" + body[0] + ")");
  const span = (from, to) => {
    const out = [];
    let cursor = from;
    while (cursor <= to) {
      out.push(cursor);
      const [year, month, day] = cursor.split("-").map(Number);
      cursor = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
    }
    return out;
  };
  const startOn = (asOf, range) => { const dates = span("2020-01-01", asOf); return dates[rangeStart(dates, range)]; };
  if (startOn("2026-03-31", "1M") !== "2026-02-28") fail("1M am 31.03.2026 startet bei " + startOn("2026-03-31", "1M"));
  if (startOn("2026-05-31", "1M") !== "2026-04-30") fail("1M am 31.05.2026 startet bei " + startOn("2026-05-31", "1M"));
  if (startOn("2024-03-31", "1M") !== "2024-02-29") fail("1M am 31.03.2024 startet bei " + startOn("2024-03-31", "1M"));
  if (startOn("2026-12-31", "6M") !== "2026-06-30") fail("6M am 31.12.2026 startet bei " + startOn("2026-12-31", "6M"));
}
const keyPattern = "/^[A-Za-z0-9._-]{20,200}$/";
if (!chat.includes(keyPattern) || app.split(keyPattern).length !== 3) fail("Gemini-Key-Muster fehlt in chat.js oder app.js");
if (expectedLastNyseSession(new Date("2026-12-23T13:00:00Z")) !== "2026-12-22") fail("Vor dem Kassaschluss zählt die vorherige NYSE-Sitzung");
if (expectedLastNyseSession(new Date("2026-12-22T22:00:00Z")) !== "2026-12-22") fail("Nach 16:30 ET zählt die Sitzung desselben Tages");
if (expectedLastNyseSession(new Date("2026-12-25T22:00:00Z")) !== "2026-12-24") fail("Am NYSE-Feiertag zählt die vorherige Sitzung");
{
  const stale = { rows: [{ d: "2026-12-18", c: 1 }, { d: "2026-12-21", c: 2 }] };
  const fresh = { rows: [{ d: "2026-12-21", c: 2 }, { d: "2026-12-22", c: 3 }] };
  let twelveCalls = 0;
  const recovered = await recoverStaleDaily(stale, {
    expected: "2026-12-22",
    retry: async () => stale,
    mapped: true,
    loadTwelve: async () => { twelveCalls += 1; return fresh; },
  });
  if (twelveCalls !== 1) fail("Eine ältere Index-Reihe muss Twelve Data fragen");
  if (!recovered.pack || recovered.pack.rows.at(-1).d !== "2026-12-22" || recovered.stale) fail("Die jüngere Index-Reihe muss übernommen werden");
  const previousFuture = { through: "2026-12-22", d1: -0.4, w1: 6.1, settle: "16:00", basis: "contract", price: 7300 };
  const aligned = alignKeptFuture({ price: 7400, d1: 0.5, w1: 5.1, through: "2026-12-21", settle: "daily", basis: "continuous", overnight: { price: 7400 } }, previousFuture, "2026-12-22");
  if (aligned.through !== "2026-12-22" || aligned.w1 !== 6.1 || aligned.d1 !== -0.4 || aligned.price !== 7400 || aligned.overnight) fail("Behaltener Index muss eine passende Future-Woche ohne Overnight behalten");
  const mismatch = weekAlignmentErrors({ quotes: { us: [
    { symbol: "^GSPC", asOf: "2026-12-22", w1: 6.16 },
    { symbol: "ES=F", through: "2026-12-21", w1: 5.12 },
    { symbol: "^NDX", asOf: "2026-12-22", w1: 7 },
    { symbol: "NQ=F", through: "2026-12-22", w1: 6.94 },
  ] } });
  if (!mismatch.some((error) => error.includes("ES-Woche endet nicht am Indexdatum"))) fail("Die Wochenprüfung darf eine Abweichung nicht durchlassen");
  const filled = completeExpectedSession(stale, [{ ts: Date.parse("2026-12-22T20:30:00Z") / 1000, o: 3, h: 4, l: 2, c: 3.5, v: 10 }], "2026-12-22", Date.parse("2026-12-23T08:00:00Z"));
  if (!filled || filled.rows.at(-1).d !== "2026-12-22" || filled.rows.at(-1).c !== 3.5) fail("Fehlende Tageskerze muss aus der abgeschlossenen Stundenkerze entstehen");
}
{
  const keptIndex = new Map();
  const index = preferFreshQuote(
    { symbol: "^GSPC", name: "S&P 500", price: 7318.07, d1: -0.2, w1: 5.4, asOf: "2026-12-21" },
    { symbol: "^GSPC", name: "S&P 500", price: 7349.16, d1: 0.65, w1: 6.16, asOf: "2026-12-22" },
  );
  if (!index.kept || index.row.asOf !== "2026-12-22") fail("^GSPC muss auf dem gespeicherten Stand 2026-12-22 bleiben");
  keptIndex.set("^GSPC", index.row.asOf);
  const future = alignKeptFuture(
    { symbol: "ES=F", name: "ES Future", price: 7393.75, d1: 0.2, w1: 5.12, asOf: "2026-12-23", through: "2026-12-21", settle: "daily", basis: "continuous", overnight: { price: 7393.75, change: 0.1, asOf: "2026-12-23" } },
    { symbol: "ES=F", through: "2026-12-22", d1: -0.38, w1: 6.13, settle: "16:00", basis: "contract", price: 7384 },
    keptIndex.get(FUTURES["ES=F"]),
  );
  if (future.through !== "2026-12-22" || future.overnight) fail("ES-Zeile muss auf through 2026-12-22 ohne Overnight ausgerichtet werden");
  const quoteErrors = weekAlignmentErrors({ quotes: { us: [
    index.row,
    future,
    { symbol: "^NDX", asOf: "2026-12-22", w1: 7 },
    { symbol: "NQ=F", through: "2026-12-22", w1: 6.94 },
  ] } });
  if (quoteErrors.length) fail("Quotes-Schleife meldet weiter einen Wochenfehler: " + quoteErrors[0]);
}
{
  const bars = (last, close) => Array.from({ length: 8 }, (_, i) => ({ d: i === 7 ? last : `2026-12-${String(10 + i).padStart(2, "0")}`, c: close - (7 - i) }));
  const previous = [
    { symbol: "^GSPC", name: "S&P 500", price: 7349.16, d1: 0.65, w1: 6.16, asOf: "2026-12-22", closeSrc: "daily" },
    { symbol: "^NDX", name: "Nasdaq 100", price: 27897.92, d1: 0.2, w1: 7, asOf: "2026-12-22", closeSrc: "daily" },
    { symbol: "ES=F", name: "ES Future", price: 7384, d1: -0.38, w1: 6.13, asOf: "2026-12-23", through: "2026-12-22", settle: "16:00", basis: "contract" },
    { symbol: "NQ=F", name: "NQ Future", price: 27803.5, d1: -1.26, w1: 6.94, asOf: "2026-12-23", through: "2026-12-22", settle: "16:00", basis: "contract" },
  ];
  const alignFuture = async (symbol, rows, indexRows) => {
    if (!FUTURES[symbol] || !indexRows || indexRows.length < 6) return null;
    const indexWeek = (indexRows.at(-1).c / indexRows.at(-6).c - 1) * 100;
    const indexDay = (indexRows.at(-1).c / indexRows.at(-2).c - 1) * 100;
    return { d1: indexDay, w1: indexWeek, through: indexRows.at(-1).d, basis: "continuous", settle: "daily", indexDay, indexWeek, overnight: { price: rows.at(-1).c, change: 0.1, asOf: rows.at(-1).d } };
  };
  const kept = await buildQuoteGroup([
    { name: "S&P 500", symbol: "^GSPC", rows: bars("2026-12-21", 7318.07), closeSrc: "daily" },
    { name: "Nasdaq 100", symbol: "^NDX", rows: bars("2026-12-21", 27500), closeSrc: "daily" },
    { name: "ES Future", symbol: "ES=F", rows: bars("2026-12-23", 7393.75), closeSrc: "daily" },
    { name: "NQ Future", symbol: "NQ=F", rows: bars("2026-12-23", 27810), closeSrc: "daily" },
  ], previous, { alignFuture });
  const keptEs = kept.find((row) => row.symbol === "ES=F");
  const keptNq = kept.find((row) => row.symbol === "NQ=F");
  if (kept.find((row) => row.symbol === "^GSPC").asOf !== "2026-12-22") fail("Behaltener Index muss asOf 2026-12-22 behalten");
  if (!keptEs || keptEs.through !== "2026-12-22" || keptEs.d1 !== -0.38 || keptEs.w1 !== 6.13 || keptEs.overnight) fail("ES muss through, d1 und w1 vom gespeicherten Stand übernehmen und Overnight verlieren");
  if (!keptNq || keptNq.through !== "2026-12-22" || keptNq.d1 !== -1.26 || keptNq.w1 !== 6.94 || keptNq.overnight) fail("NQ muss through, d1 und w1 vom gespeicherten Stand übernehmen und Overnight verlieren");
  if (weekAlignmentErrors({ quotes: { us: kept } }).length) fail("Ausgerichtete Quotes dürfen die Wochenprüfung nicht verfehlen");

  const stamped = await buildQuoteGroup([
    { name: "S&P 500", symbol: "^GSPC", rows: bars("2026-12-23", 7430.93), closeSrc: "hourly", closeAt: "2026-12-23T21:00:00.000Z" },
  ], [], {});
  if (!stamped[0] || stamped[0].closeAt !== "2026-12-23T21:00:00.000Z" || stamped[0].closeSrc !== "hourly") fail("Die Quote muss closeAt der Stundenkerze übernehmen");
  const hourly = await buildQuoteGroup([
    { name: "S&P 500", symbol: "^GSPC", rows: bars("2026-12-22", 7318.07), closeSrc: "hourly" },
    { name: "Nasdaq 100", symbol: "^NDX", rows: bars("2026-12-22", 27528.26), closeSrc: "daily" },
    { name: "ES Future", symbol: "ES=F", rows: bars("2026-12-23", 7393.75), closeSrc: "daily" },
    { name: "NQ Future", symbol: "NQ=F", rows: bars("2026-12-23", 27810), closeSrc: "daily" },
  ], previous, { alignFuture });
  const held = hourly.find((row) => row.symbol === "^GSPC");
  if (!held || held.price !== 7349.16 || held.closeSrc !== "daily") fail("Gespeicherter Tagesschluss muss gegen einen Stundenschluss am selben Datum bleiben");
  const heldEs = hourly.find((row) => row.symbol === "ES=F");
  if (!heldEs || heldEs.through !== "2026-12-22" || heldEs.w1 !== 6.13 || heldEs.overnight) fail("Bleibt der Index auf dem Tagesschluss, muss die ES-Woche dazu passen");
  if (weekAlignmentErrors({ quotes: { us: hourly } }).length) fail("Gehaltener Tagesschluss darf die Wochenprüfung nicht verfehlen");

  const stale = { rows: [{ d: "2026-12-18", c: 1 }, { d: "2026-12-21", c: 2 }] };
  const current = { rows: [{ d: "2026-12-21", c: 2 }, { d: "2026-12-22", c: 3 }], closeSrc: "twelve" };
  const recovered = await recoverStaleDaily(stale, {
    expected: "2026-12-22",
    retry: async () => stale,
    mapped: true,
    loadTwelve: async () => current,
  });
  if (!recovered.pack || recovered.pack.rows.at(-1).d !== "2026-12-22" || recovered.stale) fail("Eine aktuelle Twelve-Reihe muss die zu alte Yahoo-Reihe ersetzen");
}
{
  const live = JSON.parse(fs.readFileSync("data.json", "utf8"));
  const weekErrors = weekAlignmentErrors(live);
  if (weekErrors.length) fail(weekErrors[0]);
  for (const key of ["quoteExtra", "quoteMiss", "quoteFallback"]) {
    if (!Number.isInteger(live.meta[key]) || live.meta[key] < 0) fail("meta." + key + " fehlt im Datenstand");
  }
  for (const symbol of ["GC=F", "SI=F", "CL=F"]) {
    const row = (live.quotes.cmdty || []).find((item) => item.symbol === symbol);
    if (!row || row.basis !== "continuous") fail(symbol + " ist nicht als fortlaufend gekennzeichnet");
  }
  const row = (live.screener || []).find((item) => item.atrExt <= 5 && Math.abs(item.distEma20) <= 3);
  if (!row) fail("Kein einstiegsnaher Screener-Titel");
  const mrna = localAnswer(live, "Hat " + row.ticker + " eine Kaufzone?");
  if (!mrna || !mrna.includes(row.ticker) || !mrna.includes("einstiegsnah") || !mrna.includes("04 Regime") || !mrna.includes("08 Screener") || !mrna.includes("Keine Anlageberatung") || /[<>]/.test(mrna)) fail("Kaufzonen-Antwort fehlt oder enthält HTML: " + mrna);
  const opp = (live.opportunities || []).find((item) => item.ticker === row.ticker);
  if (opp && (opp.quality || (opp.structure || []).length) && !mrna.includes("07 Opportunities")) fail("Opportunities-Quelle fehlt");
  const regime = localAnswer(live, "Wie ist das Regime?");
  if (!regime || !regime.includes(String(live.regime.state)) || !regime.includes(String(live.regime.score))) fail("Regime-Antwort fehlt");
  const rule = localAnswer(live, "Was ist eine Kaufzone?");
  if (!rule || !rule.includes("ATR-Extension")) fail("Kaufzonen-Regel fehlt");
  if (localAnswer(live, "Hat Bitcoin eine Kaufzone?")?.includes("keinen passenden Titel") !== true) fail("Unbekannter Titel darf keine Zone erfinden");
  const dax = (live.universe || []).find((item) => /\.DE$/.test(item.ticker));
  if (dax) {
    const answer = localAnswer(live, "Hat " + dax.ticker + " eine Kaufzone?");
    if (!answer || !answer.includes(dax.ticker) || answer.includes("Deere")) fail("DAX-Ticker darf nicht als US-Kürzel gelesen werden: " + answer);
  }
  if (localAnswer(live, "Was ist eine Aktie?") !== null) fail("Allgemeine Frage darf keinen Datenstand erfinden");
  const machines = localAnswer(live, "Hat Intuitive Machines eine Kaufzone?");
  if (!machines || !machines.includes("LUNR") || machines.includes("ISRG")) fail("Intuitive Machines darf nicht Intuitive Surgical treffen");
  if (localAnswer(live, "Was ist Apple?") !== null) fail("Was ist Apple bleibt ohne Datenstand-Kaufzone");
  const calls = [];
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const href = String(url);
    calls.push(href);
    if (!href.includes(MODEL) || href.includes("key=")) fail("Modell-Aufruf ist falsch: " + href.split("?")[0]);
    if (!init || !init.headers || init.headers["x-goog-api-key"] !== "AIzaTestKey0123456789abcd") fail("Key geht nicht nur im Header");
    const body = JSON.parse(init.body);
    if (!body.tools || !body.tools[0] || !body.tools[0].google_search) fail("Websuche fehlt");
    return Response.json({ candidates: [{ content: { parts: [{ thought: true, text: "intern" }, { text: "Webhinweis <b>x</b>" }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://example.com/markt", title: "Marktbericht" } }, { web: { uri: "http://example.com/klar", title: "unsicher" } }, { web: { uri: "javascript:alert(1)", title: "nein" } }] } }] });
  };
  try {
    const missing = await internetAnswer({ question: "Test", dataText: "Daten", key: "", signal: undefined, cache: new Map() });
    if (calls.length || !missing.some((part) => part.text && part.text.includes("Gemini-Key"))) fail("Ohne Key darf kein Modell aufgerufen werden");
    const cache = new Map();
    const web = await internetAnswer({ question: "Hat MRNA eine Kaufzone?", dataText: "einstiegsnah", key: "AIzaTestKey0123456789abcd", signal: undefined, cache });
    if (!web.some((part) => part.text === "Webhinweis <b>x</b>") || web.some((part) => part.text === "intern")) fail("Internet-Text ist falsch");
    if (!web.some((part) => part.text && part.text.startsWith("Quelle: Internet"))) fail("Internet-Quelle fehlt");
    const links = web.filter((part) => part.href);
    if (links.length !== 1 || links[0].href !== "https://example.com/markt") fail("Nur https-Quellen dürfen verlinkt werden");
    await internetAnswer({ question: "Hat MRNA eine Kaufzone?", dataText: "einstiegsnah", key: "AIzaTestKey0123456789abcd", signal: undefined, cache });
    if (calls.length !== 1) fail("Dieselbe Internet-Antwort muss im Tab zwischengespeichert werden");
    const dotted = "AQ.ExampleGeminiKeyForTheTest0123456789";
    const quotaCalls = [];
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(init.body);
      quotaCalls.push(body.tools ? "search" : "plain");
      if (init.headers["x-goog-api-key"] !== dotted) fail("Punkt im Gemini-Key wird verworfen");
      if (body.tools) return new Response("limit", { status: 429 });
      return Response.json({ candidates: [{ content: { parts: [{ text: "Modellhinweis ohne aktuelle Websuche." }] } }] });
    };
    const limited = await internetAnswer({ question: "Kontingent", dataText: "Daten", key: dotted, signal: undefined, cache: new Map() });
    if (quotaCalls.join() !== "search,plain") fail("Abgelehnte Websuche muss ohne Suche erneut fragen");
    if (!limited.some((part) => part.text === "Modellhinweis ohne aktuelle Websuche.")) fail("Antwort ohne Websuche fehlt");
    if (!limited.some((part) => part.text && part.text.includes("kostenlosen Stufe"))) fail("Quelle muss die kostenlose Stufe nennen");
    const switched = [];
    globalThis.fetch = async (url, init) => {
      const href = String(url);
      const id = href.split("/models/")[1].split(":")[0];
      const body = JSON.parse(init.body);
      switched.push(id + (body.tools ? ":search" : ":plain"));
      if (id === "gemini-3.5-flash-lite") return new Response("down", { status: body.tools ? 429 : 503 });
      if (id === "gemini-3.1-flash-lite" && !body.tools) return Response.json({ candidates: [{ content: { parts: [{ text: "Antwort vom Ausweichmodell." }] } }] });
      return new Response("down", { status: 503 });
    };
    const fallback = await internetAnswer({ question: "Ausfall", dataText: "Daten", key: dotted, signal: undefined, cache: new Map() });
    if (switched.join() !== "gemini-3.5-flash-lite:search,gemini-3.5-flash-lite:plain,gemini-3.1-flash-lite:plain") fail("Ausfall muss das nächste günstige Modell fragen: " + switched.join());
    if (!fallback.some((part) => part.text === "Antwort vom Ausweichmodell.")) fail("Antwort des Ausweichmodells fehlt");
    if (!fallback.some((part) => part.text && part.text.includes("Gemini 3.1 Flash-Lite"))) fail("Quelle muss das Ausweichmodell nennen");
  } finally { globalThis.fetch = previous; }
}
// Fehlerpfad: zu kleines Universum → Exit ≠ 0, vorhandene data.json bleibt unverändert
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-fail-")), out = path.join(dir, "data.json"), keep = '{"meta":{"keep":true}}';
  fs.writeFileSync(out, keep); fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ themes: { X: ["AAA", "BBB"] }, mega: [] }));
  let code = 0; try { execFileSync("node", [path.resolve("scripts/build-data.mjs")], { cwd: dir, env: { ...process.env, MOCK: "1", OUT: out }, stdio: "ignore" }); } catch (e) { code = e.status; }
  if (code !== 1) fail("Build mit zu kleinem Universum muss mit Exit 1 abbrechen (war " + code + ")");
  if (fs.readFileSync(out, "utf8") !== keep) fail("data.json wurde trotz Validierungsfehler überschrieben");
}
console.log("SMOKE OK – regime", d.regime.score, d.regime.state, "| universe", d.meta.universe, "| css", hash.slice(0, 18) + "…");
