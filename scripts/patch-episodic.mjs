// Schreibt nur das Feld episodic in eine bestehende data.json.
// Regime, History und die übrigen Snapshot-Felder bleiben unverändert.
// ETFs, Indizes und Futures bleiben draußen. Themen kommen aus derselben Liste wie der Build.
import fs from "node:fs";
import { scanEpisodic } from "./episodic.mjs";
import { cashSessionClosed, nyYmd } from "./market-session.mjs";
import { validate } from "./schema.mjs";
import { DEFAULT_THEMES, themeFor } from "./themes.mjs";

const file = process.argv[2] || "data.json";
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const config = fs.existsSync("config.json") ? JSON.parse(fs.readFileSync("config.json", "utf8")) : {};
const themes = config.themes || DEFAULT_THEMES;
const names = new Map((data.universe || []).map((row) => [row.ticker, row.name || row.ticker]));
const etfs = new Set((data.martin && data.martin.etfs || []).map((row) => row.ticker));
const tickers = [...names.keys()].filter((ticker) => ticker && !ticker.startsWith("^") && !ticker.includes("=") && !etfs.has(ticker));

function settle(rows) {
  if (rows.length < 2) return rows;
  if (rows.at(-1).d === nyYmd() && !cashSessionClosed()) return rows.slice(0, -1);
  return rows;
}

async function candles(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1y`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!response.ok) throw new Error(String(response.status));
      const res = (await response.json()).chart.result[0];
      const quote = res.indicators.quote[0];
      const rows = settle(res.timestamp.map((ts, i) => ({
        d: nyYmd(new Date(ts * 1000)),
        o: quote.open?.[i] ?? quote.close[i],
        c: quote.close[i],
        h: quote.high[i],
        l: quote.low[i],
        v: quote.volume[i]
      })).filter((row) => row.c != null && row.h != null && row.l != null && row.o != null));
      if (rows.length < 64) throw new Error("short");
      return rows;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  return null;
}

const series = [];
const skipped = [];
let cursor = 0;
async function worker() {
  while (cursor < tickers.length) {
    const ticker = tickers[cursor++];
    const rows = await candles(ticker);
    if (rows) series.push({ t: ticker, name: names.get(ticker), theme: themeFor(ticker, themes), rows });
    else skipped.push(ticker);
  }
}
await Promise.all(Array.from({ length: 6 }, () => worker()));
if (series.length < 10) {
  console.error("Zu wenige Reihen für einen Episodic-Backtest:", series.length, "übersprungen:", skipped.join(","));
  process.exit(1);
}
const next = { ...data, episodic: scanEpisodic(series, { earnings: data.earnings && data.earnings.map }) };
const errors = validate(next);
if (errors.length) {
  console.error("Validierung fehlgeschlagen – data.json bleibt unverändert:\n- " + errors.join("\n- "));
  process.exit(1);
}
const temp = file + ".tmp";
fs.writeFileSync(temp, JSON.stringify(next));
fs.renameSync(temp, file);
const video = next.episodic.backtest.video;
const qulla = next.episodic.backtest.qulla;
console.log(JSON.stringify({
  tickers: tickers.length,
  series: series.length,
  skipped: skipped.length,
  recent: next.episodic.recent.length,
  video,
  qulla
}));
