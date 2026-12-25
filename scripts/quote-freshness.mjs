// Eine Tagesreihe ist zu alt, wenn ihre letzte Kerze vor der erwarteten Sitzung endet.
import { nyYmd } from "./market-session.mjs";

const SESSION_SETTLE_MS = 3 * 60 * 60 * 1000;

export function lastBarDate(pack) {
  const row = pack && Array.isArray(pack.rows) ? pack.rows.at(-1) : null;
  return row && typeof row.d === "string" ? row.d : "";
}

export function seriesStale(pack, expected) {
  const last = lastBarDate(pack);
  return !!expected && (!last || last < expected);
}

/** Yahoo lässt die Tageskerze manchmal ohne Schluss. Nach Sitzungsende trägt die letzte Stundenkerze den Tag nach. */
export function completeExpectedSession(pack, hourlyRows, expected, now = Date.now()) {
  if (!pack || !Array.isArray(pack.rows) || !expected || lastBarDate(pack) >= expected) return pack;
  const session = [];
  for (const row of hourlyRows || []) {
    if (!row || !(row.c > 0) || typeof row.ts !== "number") continue;
    if (nyYmd(new Date(row.ts * 1000)) !== expected) continue;
    session.push(row);
  }
  if (!session.length) return pack;
  const closeBar = session[session.length - 1];
  if (now - closeBar.ts * 1000 < SESSION_SETTLE_MS) return pack;
  const added = {
    d: expected,
    utc: expected,
    ts: closeBar.ts,
    o: session[0].o ?? session[0].c,
    h: Math.max(...session.map((row) => (row.h > 0 ? row.h : row.c))),
    l: Math.min(...session.map((row) => (row.l > 0 ? row.l : row.c))),
    c: closeBar.c,
    v: session.reduce((sum, row) => sum + (row.v > 0 ? row.v : 0), 0),
  };
  return { ...pack, rows: [...pack.rows, added], pending: null };
}

/** Twelve und Stooq liefern den Indexschluss nicht. Der ETF-Tagesschritt setzt den letzten Indexstand fort. */
export const INDEX_PROXY = { "^GSPC": "SPY", "^NDX": "QQQ" };

const PROXY_TRACK = 0.005;

function closeOf(row) {
  return row && row.c > 0 ? row.c : null;
}

function dayReturn(rows, day) {
  const index = (rows || []).findIndex((row) => row && row.d === day);
  if (index < 1) return null;
  const prev = closeOf(rows[index - 1]);
  const now = closeOf(rows[index]);
  if (!(prev > 0) || !(now > 0)) return null;
  return now / prev - 1;
}

function tracksIndex(pack, etfRows, before) {
  const etfDays = new Set((etfRows || []).filter((row) => row && row.d && row.d < before && row.c > 0).map((row) => row.d));
  const common = (pack.rows || []).filter((row) => row && row.d && row.d < before && row.c > 0 && etfDays.has(row.d)).map((row) => row.d);
  const days = common.filter((day) => dayReturn(pack.rows, day) != null && dayReturn(etfRows, day) != null).slice(-3);
  if (!days.length) return false;
  return days.every((day) => {
    const indexRet = dayReturn(pack.rows, day);
    const etfRet = dayReturn(etfRows, day);
    return indexRet != null && etfRet != null && Math.abs(etfRet - indexRet) <= PROXY_TRACK;
  });
}

/** Twelve-Schluss verwerfen, wenn er mehr als 20 % vom gespeicherten Kurs oder von Yahoo abweicht. */
export function twelveClosePlausible(twelveClose, references) {
  if (!(twelveClose > 0)) return false;
  return (references || []).every((reference) => !(reference > 0) || Math.abs(twelveClose / reference - 1) <= 0.2);
}

export function applyIndexProxy(pack, etfRows, expected, proxySymbol) {
  if (!pack || !Array.isArray(pack.rows) || !expected || !proxySymbol || lastBarDate(pack) >= expected) return pack;
  const prev = pack.rows.at(-1);
  if (!prev || !(prev.c > 0) || typeof prev.d !== "string") return pack;
  const etfPrev = (etfRows || []).find((row) => row && row.d === prev.d && row.c > 0);
  const etfNow = (etfRows || []).find((row) => row && row.d === expected && row.c > 0);
  if (!etfPrev || !etfNow) return pack;
  const adjusted = etfPrev.ac > 0 && etfNow.ac > 0;
  // Ohne bereinigten Schluss würde die Dividende den Indexschluss am Ex-Tag nach unten ziehen.
  if (etfNow.exDiv && !adjusted) return pack;
  const etfPrevPx = adjusted ? etfPrev.ac : etfPrev.c;
  const etfNowPx = adjusted ? etfNow.ac : etfNow.c;
  // Der Vortag bzw. die letzten drei gemeinsamen Tage müssen auf 0,5 Prozentpunkte zusammenpassen.
  // Der fehlende Tag selbst darf ein Crash oder eine Rally über 5 % sein.
  if (!tracksIndex(pack, etfRows, expected)) return pack;
  const close = prev.c * (etfNowPx / etfPrevPx);
  if (!(close > 0)) return pack;
  // Hoch, Tief und Volumen sind nur Platzhalter. Der Proxy kennt nur den fortgeschriebenen Schluss.
  const added = { d: expected, utc: expected, o: prev.c, h: Math.max(prev.c, close), l: Math.min(prev.c, close), c: close, v: 0 };
  return { ...pack, rows: [...pack.rows, added], pending: null, closeSrc: "proxy", proxy: proxySymbol };
}

export function newerPack(current, candidate) {
  if (!candidate || !Array.isArray(candidate.rows) || !candidate.rows.length) return current || null;
  if (!current || !Array.isArray(current.rows) || !current.rows.length) return candidate;
  return lastBarDate(candidate) > lastBarDate(current) ? candidate : current;
}

export async function recoverStaleDaily(pack, { expected, retry, loadTwelve, mapped, wait } = {}) {
  let current = pack || null;
  if (!seriesStale(current, expected)) return { pack: current, twelve: false, stale: false };
  for (let attempt = 0; attempt < 2; attempt++) {
    if (wait) await wait(attempt);
    const again = retry ? await retry() : null;
    current = newerPack(current, again);
    if (!seriesStale(current, expected)) return { pack: current, twelve: false, stale: false };
  }
  let twelve = false;
  if (mapped && loadTwelve) {
    twelve = true;
    current = newerPack(current, await loadTwelve());
  }
  return { pack: current, twelve, stale: seriesStale(current, expected) };
}

/** Behält der Index den gespeicherten Stand, muss die Future-Woche zu diesem Indexdatum passen. */
export function alignKeptFuture(fresh, previous, indexAsOf) {
  if (!fresh || !previous || !indexAsOf || previous.through !== indexAsOf) return fresh;
  const next = { ...fresh, through: previous.through, d1: previous.d1, w1: previous.w1 };
  if (previous.settle) next.settle = previous.settle;
  if (previous.basis) next.basis = previous.basis;
  // Overnight gehört zum frischen Future-Schluss und passt nicht zum behaltenen Indexstand.
  delete next.overnight;
  return next;
}
