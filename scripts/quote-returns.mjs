// Datumsgenaue Renditen. Futures behalten die laufende Kerze für den Overnight-Preis.
// 1T und 1W kommen aus einem einzigen Kontrakt und enden am Kassa-Schluss (16:00 ET),
// nicht an der fortlaufenden Reihe und nicht an der Abend-Session ab 18:00 ET.
import { HOL, earlyCloseYmd, nyParts, nyYmd } from "./market-session.mjs";

export const BASIS_LIMIT = 1.5;
export const FUTURES = { "ES=F": "^GSPC", "NQ=F": "^NDX" };
export const CONTINUOUS_FUTURES = new Set(["GC=F", "SI=F", "CL=F"]);
const US_CASH_INDEX = new Set(["^GSPC", "^IXIC", "^NDX", "^DJI", "^RUT", "^VIX"]);
const SESSION_SETTLE_MS = 3 * 60 * 60 * 1000;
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

const CL_MONTHS = "FGHJKMNQUVXZ";

function shiftYmd(ymd, days) {
  const [year, month, day] = String(ymd).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function businessDay(ymd) {
  const [year, month, day] = String(ymd).split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dow !== 0 && dow !== 6 && !HOL.has(ymd);
}

// CL verfällt drei Handelstage vor dem 25. des Vormonats, vier wenn der 25. kein Handelstag ist.
function crudeExpiry(year, month) {
  const prior = new Date(Date.UTC(year, month - 1, 1));
  prior.setUTCMonth(prior.getUTCMonth() - 1);
  const anchor = new Date(Date.UTC(prior.getUTCFullYear(), prior.getUTCMonth(), 25)).toISOString().slice(0, 10);
  let left = businessDay(anchor) ? 3 : 4;
  let cursor = anchor;
  while (left > 0) {
    cursor = shiftYmd(cursor, -1);
    if (businessDay(cursor)) left -= 1;
  }
  return cursor;
}

export function monthlySymbols(root, ymd) {
  const prefix = String(root || "").replace(/=F$/, "");
  const [year, month] = String(ymd).split("-").map(Number);
  if (!prefix || !Number.isInteger(year) || !Number.isInteger(month)) return [];
  const list = [];
  for (let offset = -2; offset <= 4; offset++) {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    const contractYear = date.getUTCFullYear();
    const contractMonth = date.getUTCMonth() + 1;
    list.push({
      expiry: crudeExpiry(contractYear, contractMonth),
      symbol: `${prefix}${CL_MONTHS[contractMonth - 1]}${String(contractYear).slice(2)}.NYM`
    });
  }
  list.sort((a, b) => a.expiry.localeCompare(b.expiry));
  const floor = shiftYmd(ymd, -10);
  return list.filter((contract) => contract.expiry >= floor).slice(0, 2).map((contract) => contract.symbol);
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
  const [y, m, d] = String(ymd).split("-").map(Number);
  const floor = new Date(Date.UTC(y, m - 1, d - 10)).toISOString().slice(0, 10);
  return list.filter((contract) => contract.expiry >= floor).slice(0, 3).map((contract) => contract.symbol);
}

// Dieselbe Tageskerze: fortlaufende Reihe und richtiger Kontrakt liegen praktisch aufeinander.
// 0,15 % lässt einen Druckunterschied durch und weist den nächsten Quartalskontrakt ab.
const CONTRACT_MATCH = 0.0015;

export function closeOnDate(rows, date) {
  let close = null;
  for (const row of rows || []) {
    if (row && row.d === date && row.c > 0) close = row.c;
  }
  return close;
}

export function selectContract(referenceClose, candidates) {
  if (!(referenceClose > 0)) return null;
  let best = null;
  for (const candidate of candidates || []) {
    if (!candidate || !(candidate.close > 0)) continue;
    const gap = Math.abs(candidate.close / referenceClose - 1);
    if (!best || gap < best.gap) best = { symbol: candidate.symbol, gap };
  }
  return best && best.gap < CONTRACT_MATCH ? best.symbol : null;
}

export function rollInWindow(continuousRows, candidates, fromDate, toDate) {
  let prev = null;
  for (const row of continuousRows || []) {
    if (!row || row.d < fromDate || row.d > toDate || !(row.c > 0)) continue;
    const options = (candidates || []).map((candidate) => ({ symbol: candidate.symbol, close: closeOnDate(candidate.rows, row.d) })).filter((candidate) => candidate.close > 0);
    const match = selectContract(row.c, options);
    if (!match) continue;
    if (prev && match !== prev) return true;
    prev = match;
  }
  return false;
}

export function appendSessionClose(dailyRows, hourlyRows, now = Date.now()) {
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
  const days = [...byDay.keys()].sort().filter((day) => {
    const session = byDay.get(day);
    const ts = session[session.length - 1].ts;
    return typeof ts === "number" && now - ts * 1000 >= SESSION_SETTLE_MS;
  });
  if (!days.length) return dailyRows;
  const extra = days.map((day) => {
    const session = byDay.get(day);
    const closeBar = session[session.length - 1];
    // Tageskerzen von Nikkei & Co. sind auf 00:00 UTC gestempelt. d folgt dieser Konvention, utc bleibt der Börsentag.
    const d = nyYmd(new Date(`${day}T00:00:00Z`));
    return { ...closeBar, d, utc: day, o: session[0].o ?? closeBar.c };
  });
  return [...dailyRows, ...extra];
}

export function cashSessionClose(rows, date) {
  const target = earlyCloseYmd(date) ? 12 * 60 : 15 * 60;
  let close = null;
  for (const row of rows || []) {
    if (!row || !(row.c > 0) || typeof row.ts !== "number") continue;
    const parts = nyParts(new Date(row.ts * 1000));
    if (parts.ymd === date && parts.mins === target) close = row.c;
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
  if (extras.allowOvernight === false) overnight = null;
  return {
    through: end,
    d1: returnBetween(rows, dayFrom, end),
    w1: extras.rollWeek ? null : returnBetween(rows, weekFrom, end),
    indexDay: returnBetween(indexRows, dayFrom, end),
    indexWeek: returnBetween(indexRows, weekFrom, end),
    basis: extras.basis || (priced === futureRows ? "continuous" : "contract"),
    settle: extras.settle || (cash && cash.c > 0 ? (earlyCloseYmd(end) ? "13:00" : "16:00") : "daily"),
    overnight
  };
}

export function preferFreshQuote(next, prev) {
  if (!prev || prev.price == null || typeof prev.asOf !== "string") return { row: next, kept: false };
  const nextDay = next && typeof next.asOf === "string" ? next.asOf.slice(0, 10) : "";
  const prevDay = prev.asOf.slice(0, 10);
  if (!nextDay || nextDay < prevDay) return { row: prev, kept: true };
  // Gleicher Tag: ein Stundenschluss darf einen Tages- oder Twelve-Schluss nicht verdrängen.
  if (nextDay === prevDay && next && next.closeSrc === "hourly" && (prev.closeSrc === "daily" || prev.closeSrc === "twelve")) {
    return { row: prev, kept: true };
  }
  // Zwei Stundenschlüsse am selben Tag: nur der spätere closeAt ersetzt den gespeicherten.
  // Zeilen ohne closeSrc bleiben ersetzbar.
  if (nextDay === prevDay && next && next.closeSrc === "hourly" && prev.closeSrc === "hourly") {
    const nextAt = Date.parse(next.closeAt);
    const prevAt = Date.parse(prev.closeAt);
    if (!Number.isFinite(nextAt) || !Number.isFinite(prevAt) || nextAt <= prevAt) return { row: prev, kept: true };
  }
  // Ein ETF-Proxy ersetzt keinen Indexschluss derselben Sitzung.
  if (nextDay === prevDay && next && next.closeSrc === "proxy" && ["daily", "twelve", "hourly", "proxy"].includes(prev.closeSrc)) {
    return { row: prev, kept: true };
  }
  return { row: next, kept: false };
}
