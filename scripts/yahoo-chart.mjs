// Yahoo-Chart: Schluss, bereinigter Schluss und Ex-Dividende am New Yorker Handelstag.
import { nyYmd } from "./market-session.mjs";

let dividendLogged = false;

export function yahooChartUrl(sym, range = "1y", interval = "1d") {
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&events=div`;
}

export function parseYahooChart(payload, interval = "1d") {
  const res = payload && payload.chart && payload.chart.result && payload.chart.result[0];
  if (!res || !Array.isArray(res.timestamp) || !res.indicators || !res.indicators.quote || !res.indicators.quote[0]) return null;
  const q = res.indicators.quote[0];
  const adj = res.indicators.adjclose && res.indicators.adjclose[0] && res.indicators.adjclose[0].adjclose;
  const dividends = Object.values((res.events && res.events.dividends) || {}).flatMap((item) => {
    if (!item || !item.date) return [];
    const iso = new Date(item.date * 1000).toISOString();
    return [{ iso, day: nyYmd(new Date(item.date * 1000)) }];
  });
  const divDays = new Set(dividends.map((item) => item.day));
  const rows = res.timestamp.map((ts, i) => {
    const at = new Date(ts * 1000);
    const close = q.close[i];
    if (close == null || (interval === "1d" && (q.high?.[i] == null || q.low?.[i] == null))) return null;
    const day = nyYmd(at);
    const adjusted = Array.isArray(adj) && adj[i] > 0 ? adj[i] : null;
    // utc ist das Kalenderdatum der Börse bei Nikkei & Co.: Yahoo stempelt die Kerze auf 00:00 UTC, das in New York noch der Vortag ist.
    return { d: day, utc: at.toISOString().slice(0, 10), ts, o: q.open?.[i] ?? close, c: close, h: q.high?.[i] ?? close, l: q.low?.[i] ?? close, v: q.volume?.[i], ...(adjusted ? { ac: adjusted } : {}), ...(divDays.has(day) ? { exDiv: true } : {}) };
  }).filter(Boolean);
  const lastTs = res.timestamp.at(-1);
  const pending = q.close.at(-1) == null && lastTs ? new Date(lastTs * 1000).toISOString().slice(0, 10) : null;
  return { rows, pending, name: (res.meta && res.meta.shortName) || "", dividends };
}

export function logYahooDividendOnce(sym, dividends) {
  if (dividendLogged || !dividends || !dividends.length) return;
  dividendLogged = true;
  const item = dividends[0];
  console.log(`Yahoo Dividende ${sym}: ${item.iso} -> Handelstag ${item.day}`);
}

export async function fetchYahooChart(sym, range, interval, pull) {
  const response = await pull(yahooChartUrl(sym, range, interval), { "User-Agent": "Mozilla/5.0" });
  if (!response || !response.ok) return null;
  return parseYahooChart(await response.json(), interval);
}
