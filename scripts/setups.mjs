// Tages-Setups aus der Kursreihe. Anchored VWAP startet am tiefsten Tief der letzten 60 Sitzungen.
import { ema } from "./indicators.mjs";

const r2 = (value, digits = 1) => value == null || !Number.isFinite(value) ? null : +value.toFixed(digits);

function avg(values) {
  const nums = values.filter((value) => Number.isFinite(value));
  return nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null;
}

export function anchoredVwap(rows, lookback = 60) {
  if (!Array.isArray(rows) || rows.length < 10) return null;
  const window = rows.slice(-lookback);
  let anchor = 0;
  for (let i = 1; i < window.length; i++) if (window[i].l < window[anchor].l) anchor = i;
  const from = rows.length - window.length + anchor;
  let pv = 0, vol = 0;
  for (const row of rows.slice(from)) {
    const typical = ((row.h || row.c) + (row.l || row.c) + row.c) / 3;
    const volume = row.v > 0 ? row.v : 0;
    if (!(typical > 0) || !(volume > 0)) continue;
    pv += typical * volume;
    vol += volume;
  }
  if (!(vol > 0)) return null;
  return { value: pv / vol, anchor: rows[from].d, bars: rows.length - from };
}

export function setupFields(rows) {
  const closes = (rows || []).map((row) => row.c);
  const last = rows && rows.at(-1);
  const ema9 = ema(closes, 9);
  const base = (rows || []).slice(-15);
  const baseHigh = base.length ? Math.max(...base.map((row) => row.h || row.c)) : null;
  const baseLow = base.length ? Math.min(...base.map((row) => row.l || row.c)) : null;
  const baseRange = last && baseHigh > 0 && baseLow > 0 ? (baseHigh - baseLow) / last.c * 100 : null;
  const recentVol = avg((rows || []).slice(-5).map((row) => row.v || 0));
  const priorVol = avg((rows || []).slice(-25, -5).map((row) => row.v || 0));
  const dryVol = recentVol != null && priorVol > 0 ? recentVol / priorVol : null;
  const avwap = anchoredVwap(rows);
  const low20 = (rows || []).slice(-20);
  let lowBar = low20[0];
  for (const row of low20) if (row && row.c > 0 && (!lowBar || row.c < lowBar.c)) lowBar = row;
  const perfFromLow = last && lowBar && lowBar.c > 0 && lowBar.d !== last.d ? (last.c / lowBar.c - 1) * 100 : null;
  return {
    ema9: r2(ema9, 2),
    distEma9: ema9 ? r2((last.c / ema9 - 1) * 100) : null,
    baseRange: r2(baseRange),
    tightBase: baseRange != null && baseRange <= 12,
    dryVol: r2(dryVol, 2),
    volumeDry: dryVol != null && dryVol <= 0.7,
    avwap: avwap ? r2(avwap.value, 2) : null,
    avwapAnchor: avwap ? avwap.anchor : null,
    distAvwap: avwap && last ? r2((last.c / avwap.value - 1) * 100) : null,
    lowDate: lowBar ? lowBar.d : null,
    perfFromLow: r2(perfFromLow),
  };
}
