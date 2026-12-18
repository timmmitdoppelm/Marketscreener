// Momentum-Map: Themen-ETFs als 1M- und 3M-Rendite gegen SPY, in Prozentpunkten.
// Das ist keine Relative-Rotation-Grafik. Der 5-Tage-Pfeil braucht sechs
// aufeinanderfolgende SPY-Sitzungen. momentum ist die Änderung des Platzes
// in dieser Gruppe (1 = stärkster), nicht die Differenz der RS-Perzentile.
import { ret, rankRs } from "./indicators.mjs";
import { nextYmd, nyseHolidays } from "./market-session.mjs";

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
  const usable = (Array.isArray(values) ? values : []).filter(finite);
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

function hasBar(rows, date) {
  return (rows || []).some((row) => row && row.d === date && row.c > 0);
}

export function consecutiveSessions(dates, holidays = nyseHolidays()) {
  if (!Array.isArray(dates) || dates.length < 2) return false;
  const closed = holidays instanceof Set ? holidays : new Set(holidays || []);
  for (let i = 1; i < dates.length; i++) {
    if (!(dates[i] > dates[i - 1])) return false;
    let cursor = nextYmd(dates[i - 1]);
    let sessions = 0;
    let guard = 0;
    while (cursor <= dates[i] && guard < 12) {
      const day = new Date(cursor + "T00:00:00Z").getUTCDay();
      if (day !== 0 && day !== 6 && !closed.has(cursor)) sessions += 1;
      if (cursor === dates[i]) break;
      cursor = nextYmd(cursor);
      guard += 1;
    }
    if (sessions !== 1) return false;
  }
  return true;
}

function rel(rows, date) {
  if (!hasBar(rows, date)) return null;
  const closes = closesUntil(rows, date);
  const r21 = ret(closes, 21);
  const r63 = ret(closes, 63);
  if (r21 == null || r63 == null) return null;
  return { r21, r63 };
}

function placesOf(items, date) {
  const rows = items.map((item) => {
    const point = item.trail.find((entry) => entry.date === date);
    return { t: item.symbol, perf: point ? point.perf : null };
  }).filter((row) => finite(row.perf));
  rows.sort((a, b) => b.perf - a.perf || a.t.localeCompare(b.t));
  const out = new Map();
  let i = 0;
  while (i < rows.length) {
    let j = i + 1;
    while (j < rows.length && rows[j].perf === rows[i].perf) j++;
    const place = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) out.set(rows[k].t, place);
    i = j;
  }
  return out;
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
  const nowPlace = placesOf(items, end);
  const thenPlace = placesOf(items, start);
  const complete = ends.length === 6 && consecutiveSessions(ends);
  const points = items.map((item) => {
    const last = item.trail.at(-1);
    const opened = item.trail.find((entry) => entry.date === start);
    const trailOk = complete && item.trail.length === 6 && item.trail[0].date === start && item.trail.at(-1).date === end;
    const momentum = trailOk && opened && finite(nowPlace.get(item.symbol)) && finite(thenPlace.get(item.symbol))
      ? thenPlace.get(item.symbol) - nowPlace.get(item.symbol)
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
  const xs = points.flatMap((point) => [point.x, ...(point.trail || []).map((step) => step.x)]);
  const ys = points.flatMap((point) => [point.y, ...(point.trail || []).map((step) => step.y)]);
  return { benchmark: "SPY", lookback: 5, asOf: end, xDomain: axisDomain(xs), yDomain: axisDomain(ys), points };
}
