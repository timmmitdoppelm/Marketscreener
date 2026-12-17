// Momentum-Map: Themen-ETFs als 1M- und 3M-Rendite gegen SPY, in Prozentpunkten.
// Der 5-Tage-Pfeil braucht sechs aufeinanderfolgende SPY-Sitzungen. Das Momentum
// ist die Änderung des RS-Rangs in dieser Gruppe über dieselben fünf Sitzungen.
import { ret, rankRs } from "./indicators.mjs";

const finite = (v) => typeof v === "number" && Number.isFinite(v);
const round2 = (v) => Math.round(v * 100) / 100;

export function quadrant(x, y) {
  return y >= 0 ? (x >= 0 ? "leading" : "weakening") : (x >= 0 ? "improving" : "lagging");
}

export function direction(momentum) {
  if (!finite(momentum)) return "unknown";
  if (momentum > 0) return "rising";
  if (momentum < 0) return "falling";
  return "steady";
}

export function axisDomain(values) {
  const usable = values.filter(finite);
  if (!usable.length || usable.every((v) => v === 0)) return { min: -5, max: 5, step: 2.5 };
  const lo = Math.min(0, ...usable);
  const hi = Math.max(0, ...usable);
  const span = hi - lo;
  const rough = span / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough);
  return {
    min: Math.floor((lo - span * 0.08) / step) * step,
    max: Math.ceil((hi + span * 0.08) / step) * step,
    step
  };
}

function closesUntil(rows, date) {
  const closes = [];
  for (const row of rows || []) {
    if (!row || typeof row.d !== "string") continue;
    if (row.d > date) break;
    if (row.c > 0) closes.push(row.c);
  }
  return closes;
}

function rel(rows, date) {
  const closes = closesUntil(rows, date);
  const r21 = ret(closes, 21);
  const r63 = ret(closes, 63);
  if (r21 == null || r63 == null) return null;
  return { r21, r63 };
}

export function buildMomentumMap(series, spyRows) {
  const empty = { benchmark: "SPY", lookback: 5, asOf: null, points: [] };
  if (!Array.isArray(spyRows) || !Array.isArray(series)) return empty;
  const dates = [...new Set(spyRows.map((row) => row && row.d).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  const ends = dates.slice(-6);
  if (ends.length < 2) return empty;
  const spyAt = new Map(ends.map((date) => [date, rel(spyRows, date)]));
  const items = [];
  for (const seriesRow of series) {
    if (!seriesRow || seriesRow.symbol === "SPY" || !Array.isArray(seriesRow.rows)) continue;
    const trail = [];
    for (const date of ends) {
      const spy = spyAt.get(date);
      const own = rel(seriesRow.rows, date);
      if (!spy || !own) continue;
      trail.push({
        date,
        x: round2(own.r21 - spy.r21),
        y: round2(own.r63 - spy.r63),
        perf: 0.6 * own.r63 + 0.4 * own.r21
      });
    }
    const last = trail.at(-1);
    if (!last || last.date !== ends.at(-1)) continue;
    items.push({ symbol: seriesRow.symbol, name: seriesRow.name || seriesRow.symbol, trail });
  }
  const start = ends[0];
  const end = ends.at(-1);
  const ranks = (date) => {
    const rows = items.map((item) => {
      const point = item.trail.find((entry) => entry.date === date);
      return { t: item.symbol, perf: point ? point.perf : null };
    });
    rankRs(rows);
    return new Map(rows.map((row) => [row.t, row.rs]));
  };
  const nowRank = ranks(end);
  const thenRank = ranks(start);
  const complete = ends.length === 6;
  const points = items.map((item) => {
    const last = item.trail.at(-1);
    const opened = item.trail.find((entry) => entry.date === start);
    const trailOk = complete && item.trail.length === 6 && item.trail[0].date === start && item.trail.at(-1).date === end;
    const momentum = trailOk && opened && finite(nowRank.get(item.symbol)) && finite(thenRank.get(item.symbol))
      ? nowRank.get(item.symbol) - thenRank.get(item.symbol)
      : null;
    return {
      symbol: item.symbol,
      name: item.name,
      x: last.x,
      y: last.y,
      rs: nowRank.get(item.symbol) ?? null,
      momentum,
      direction: direction(momentum),
      quadrant: quadrant(last.x, last.y),
      trail: trailOk ? item.trail.map(({ date, x, y }) => ({ date, x, y })) : []
    };
  }).sort((a, b) => a.symbol.localeCompare(b.symbol, "de"));
  return { benchmark: "SPY", lookback: 5, asOf: end, points };
}
