// Datumsgenaue Renditen. Futures behalten die laufende Kerze für den Overnight-Preis,
// 1T und 1W enden aber am letzten Indexdatum, nicht an der eigenen späteren Kerze.
export const BASIS_LIMIT = 1.5;
export const FUTURES = { "ES=F": "^GSPC", "NQ=F": "^IXIC" };
const US_CASH_INDEX = new Set(["^GSPC", "^IXIC", "^DJI", "^RUT", "^VIX"]);

export function dropsOpenCashBar(sym) {
  if (typeof sym !== "string" || !sym) return false;
  if (sym.includes("=") || sym.includes("-")) return false;
  if (sym.startsWith("^")) return US_CASH_INDEX.has(sym);
  return /^[A-Z.]{1,10}$/.test(sym);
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

export function futureQuoteReturns(futureRows, indexRows) {
  if (!Array.isArray(futureRows) || !Array.isArray(indexRows) || indexRows.length < 6) return null;
  const endRow = indexRows.at(-1);
  if (!endRow || typeof endRow.d !== "string") return null;
  const end = endRow.d;
  const dayFrom = indexRows.at(-2).d;
  const weekFrom = indexRows.at(-6).d;
  const settle = [...futureRows].reverse().find((row) => row && row.d <= end && row.c > 0) || null;
  const last = futureRows.at(-1);
  const overnight = settle && last && last.d > settle.d && settle.c > 0 && last.c > 0
    ? { price: last.c, change: (last.c / settle.c - 1) * 100, asOf: last.utc || last.d }
    : null;
  return {
    through: end,
    d1: returnBetween(futureRows, dayFrom, end),
    w1: returnBetween(futureRows, weekFrom, end),
    indexDay: returnBetween(indexRows, dayFrom, end),
    indexWeek: returnBetween(indexRows, weekFrom, end),
    overnight
  };
}
