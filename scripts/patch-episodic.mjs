// Schreibt nur das Feld episodic in eine bestehende data.json.
// Regime, History und die übrigen Snapshot-Felder bleiben unverändert.
import fs from "node:fs";
import { scanEpisodic } from "./episodic.mjs";
import { nyYmd } from "./market-session.mjs";

const file = process.argv[2] || "data.json";
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const names = new Map((data.universe || []).map((row) => [row.ticker, row.name || row.ticker]));
const themes = new Map();
for (const row of [...(data.screener || []), ...(data.opportunities || [])]) {
  const theme = row.theme || row.narrative;
  if (row.ticker && theme && !themes.has(row.ticker)) themes.set(row.ticker, theme);
}
const tickers = [...names.keys()];

async function candles(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1y`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!response.ok) throw new Error(String(response.status));
      const res = (await response.json()).chart.result[0];
      const quote = res.indicators.quote[0];
      const rows = res.timestamp.map((ts, i) => ({
        d: nyYmd(new Date(ts * 1000)),
        o: quote.open[i] ?? quote.close[i],
        c: quote.close[i],
        h: quote.high[i],
        l: quote.low[i],
        v: quote.volume[i]
      })).filter((row) => row.c != null && row.h != null && row.l != null && row.o != null);
      if (rows.length < 30) throw new Error("short");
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
    if (rows) series.push({ t: ticker, name: names.get(ticker), theme: themes.get(ticker) || "", rows });
    else skipped.push(ticker);
  }
}
await Promise.all(Array.from({ length: 6 }, () => worker()));
if (series.length < 10) {
  console.error("Zu wenige Reihen für einen Episodic-Backtest:", series.length, "übersprungen:", skipped.join(","));
  process.exit(1);
}
data.episodic = scanEpisodic(series, { earnings: data.earnings && data.earnings.map });
fs.writeFileSync(file, JSON.stringify(data));
const video = data.episodic.backtest.video;
const qulla = data.episodic.backtest.qulla;
console.log(JSON.stringify({
  tickers: tickers.length,
  series: series.length,
  skipped: skipped.length,
  recent: data.episodic.recent.length,
  video,
  qulla
}));
