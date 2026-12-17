// Datumsgenaue Renditen. Futures behalten die laufende Kerze für den Overnight-Preis.
// 1T und 1W kommen aus einem einzigen Kontrakt und enden am Kassa-Schluss (16:00 ET),
// nicht an der fortlaufenden Reihe und nicht an der Abend-Session ab 18:00 ET.
import { nyParts } from "./market-session.mjs";

export const BASIS_LIMIT = 1.5;
export const FUTURES = { "ES=F": "^GSPC", "NQ=F": "^IXIC" };
const US_CASH_INDEX = new Set(["^GSPC", "^IXIC", "^DJI", "^RUT", "^VIX"]);
const QUARTERS = [[3, "H"], [6, "M"], [9, "U"], [12, "Z"]];

export function dropsOpenCashBar(sym) {
  if (typeof sym !== "string" || !sym) return false;
  if (sym.includes("=")) return false;
  if (/-USD$/i.test(sym)) return false;
  if (sym.startsWith("^")) return US_CASH_INDEX.has(sym);
  // US-Aktien inklusive Klassen wie BRK-B und BRK.B. Krypto bleibt bei der Endung -USD außen vor.
  return /^[A-Z]{1,5}([.-][A-Z]{1,2})?$/.test(sym);
}

export function returnBetween(rows, fromDate, toDate) {
  let base = null, end = null;
  for (const row of rows || []) {
    if (!row || typeof row.d !== "string") continue;
    if (row.d <= fromDate) base = row;
    if (row.d <= toDate) end = row;
  }
  if (!base || !end || base.d === end.d || !(base.c > 0) || !(end.c > 0)) return null;
  return (end.c / base.c - 1) * 100;
}

function thirdFriday(year, month) {
  const dow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((5 - dow + 7) % 7) + 14;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function quarterlySymbols(root, ymd) {
  const prefix = String(root || "").replace(/=F$/, "");
  const year = Number(String(ymd).slice(0, 4));
  if (!prefix || !Number.isInteger(year)) return [];
  const list = [];
  for (let y = year - 1; y <= year + 1; y++) {
    for (const [month, code] of QUARTERS) {
      list.push({ expiry: thirdFriday(y, month), symbol: `${prefix}${code}${String(y).slice(2)}.CME` });
    }
  }
  list.sort((a, b) => a.expiry.localeCompare(b.expiry));
  const at = list.findIndex((contract) => contract.expiry >= ymd);
  const start = Math.max(0, (at < 0 ? list.length - 1 : at) - 1);
  return list.slice(start, start + 3).map((contract) => contract.symbol);
}

// Der Abendkurs liegt bis zu etwa 0,5 % vom 16:00-Schluss desselben Kontrakts.
// Der benachbarte Quartalskontrakt liegt etwa 0,9 % daneben. 0,75 % trennt beides.
const CONTRACT_MATCH = 0.0075;

export function selectContract(liveClose, candidates) {
  if (!(liveClose > 0)) return null;
  let best = null;
  for (const candidate of candidates || []) {
    if (!candidate || !(candidate.close > 0)) continue;
    const gap = Math.abs(candidate.close / liveClose - 1);
    if (!best || gap < best.gap) best = { symbol: candidate.symbol, gap };
  }
  return best && best.gap < CONTRACT_MATCH ? best.symbol : null;
}

export function appendSessionClose(dailyRows, hourlyRows) {
  if (!Array.isArray(dailyRows) || !dailyRows.length || !Array.isArray(hourlyRows)) return dailyRows;
  const last = [...dailyRows].reverse().find((row) => row && row.c > 0 && (row.utc || row.d));
  if (!last) return dailyRows;
  const dailyDay = last.utc || last.d;
  const byDay = new Map();
  for (const row of hourlyRows) {
    if (!row || !(row.c > 0)) continue;
    const day = row.utc || row.d;
    if (!day || day <= dailyDay) continue;
    const bucket = byDay.get(day) || [];
    bucket.push(row);
    byDay.set(day, bucket);
  }
  const days = [...byDay.keys()].sort();
  if (!days.length) return dailyRows;
  const extra = days.map((day) => {
    const session = byDay.get(day);
    const closeBar = session[session.length - 1];
    return { ...closeBar, o: session[0].o ?? closeBar.c };
  });
  return [...dailyRows, ...extra];
}

export function cashSessionClose(rows, date) {
  let close = null;
  for (const row of rows || []) {
    if (!row || !(row.c > 0) || typeof row.ts !== "number") continue;
    const parts = nyParts(new Date(row.ts * 1000));
    if (parts.ymd === date && parts.mins === 15 * 60) close = row.c;
  }
  return close;
}

export function futureQuoteReturns(futureRows, indexRows, extras = {}) {
  if (!Array.isArray(futureRows) || !Array.isArray(indexRows) || indexRows.length < 6) return null;
  const endRow = indexRows.at(-1);
  if (!endRow || typeof endRow.d !== "string") return null;
  const end = endRow.d;
  const dayFrom = indexRows.at(-2).d;
  const weekFrom = indexRows.at(-6).d;
  const priced = Array.isArray(extras.contractRows) && extras.contractRows.length ? extras.contractRows : futureRows;
  let rows = priced;
  const cash = extras.cashClose;
  if (cash && cash.d === end && cash.c > 0) {
    rows = priced.map((row) => row && row.d === end ? { ...row, c: cash.c } : row);
    if (!rows.some((row) => row && row.d === end)) rows = [...rows, { d: end, c: cash.c }];
  }
  const settle = [...priced].reverse().find((row) => row && row.d <= end && row.c > 0) || null;
  const last = futureRows.at(-1);
  let overnight = null;
  if (settle && last && last.d > settle.d && settle.c > 0 && last.c > 0) {
    overnight = { price: last.c, change: (last.c / settle.c - 1) * 100, asOf: last.utc || last.d };
  } else if (cash && cash.d === end && cash.c > 0 && last && last.c > 0 && Math.abs(last.c / cash.c - 1) > 0.0015) {
    overnight = { price: last.c, change: (last.c / cash.c - 1) * 100, asOf: last.utc || last.d };
  }
  return {
    through: end,
    d1: returnBetween(rows, dayFrom, end),
    w1: returnBetween(rows, weekFrom, end),
    indexDay: returnBetween(indexRows, dayFrom, end),
    indexWeek: returnBetween(indexRows, weekFrom, end),
    overnight
  };
}

export function preferFreshQuote(next, prev) {
  if (!prev || prev.price == null || typeof prev.asOf !== "string") return { row: next, kept: false };
  const nextDay = next && typeof next.asOf === "string" ? next.asOf.slice(0, 10) : "";
  const prevDay = prev.asOf.slice(0, 10);
  if (!nextDay || nextDay < prevDay) return { row: prev, kept: true };
  return { row: next, kept: false };
}
