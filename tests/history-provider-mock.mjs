// Preload für Score-History-Smoke: feste NY-Handelstage und keine echten Provider-Aufrufe.
import { appendFileSync } from "node:fs";

const RealDate = Date, now = Date.parse("2026-12-15T20:00:00Z");
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
};
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, delay, ...args) => realTimeout(fn, 0, ...args);
const bars = [];
for (let i = 760; i >= 0; i--) {
  const date = new Date(now - i * 864e5), day = date.getUTCDay();
  if (day > 0 && day < 6) bars.push({
    datetime: date.toISOString().slice(0, 10), timestamp: date.getTime() / 1000,
    close: 100 + bars.length, high: 101 + bars.length, low: 99 + bars.length, volume: 1e6
  });
}
globalThis.fetch = async (input) => {
  const url = new URL(input);
  const twelve = url.hostname === "api.twelvedata.com";
  if (!twelve && url.hostname !== "query1.finance.yahoo.com") throw new Error("Unmocked provider");
  if (url.searchParams.get("interval") === "5m") return { ok: false, json: async () => ({}) };
  const ticker = twelve ? url.searchParams.get("symbol") : decodeURIComponent(url.pathname.split("/").at(-1));
  const extended = url.searchParams.get("range") === "2y" || url.searchParams.get("outputsize") === "504";
  appendFileSync(process.env.HISTORY_REQUESTS, `${twelve ? "twelve" : "yahoo"} ${ticker} ${extended ? "long" : "year"}\n`);
  const partial = process.env.HISTORY_COVERAGE === "partial";
  const short = !extended || (ticker === "QQQ" && (!twelve || process.env.HISTORY_COVERAGE === "no-qqq")) ||
    (partial && ["S10", "S11", "S12"].includes(ticker));
  const rows = bars.slice(short ? -252 : -504).filter(({ datetime }) =>
    !(ticker === "QQQ" && !extended && datetime === "2026-12-14") &&
    !(ticker === "S01" && datetime === "2026-09-01"));
  const quote = Object.fromEntries(["close", "high", "low", "volume"].map((k) => [k, rows.map((r) => r[k])]));
  return { ok: true, json: async () => twelve
    ? { values: [...rows].reverse() }
    : { chart: { result: [{ timestamp: rows.map((r) => r.timestamp), indicators: { quote: [quote] }, meta: {} }] } } };
};
