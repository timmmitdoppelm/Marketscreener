// Eine Quote-Gruppe: frische Kerzen, gespeicherter Stand und die Future-Woche am Indexdatum.
import { ret } from "./indicators.mjs";
import { alignKeptFuture } from "./quote-freshness.mjs";
import { BASIS_LIMIT, CONTINUOUS_FUTURES, FUTURES, dropsOpenCashBar, preferFreshQuote } from "./quote-returns.mjs";

const r2 = (v, d = 1) => (v == null || !Number.isFinite(+v) ? null : +(+v).toFixed(d));

export async function buildQuoteGroup(loaded, previousRows, hooks = {}) {
  const bySym = new Map((loaded || []).filter((item) => item.rows).map((item) => [item.symbol, item.rows]));
  const stored = new Map((previousRows || []).map((row) => [row.symbol, row]));
  const keptIndex = new Map();
  const built = [];
  const warn = hooks.warn || (() => {});
  for (const item of loaded || []) {
    const previous = stored.get(item.symbol);
    if (!item.rows) {
      const kept = preferFreshQuote({ name: item.name, symbol: item.symbol, price: null, d1: null, w1: null, asOf: null }, previous);
      if (kept.kept) {
        if (hooks.noteFallback) hooks.noteFallback(item.symbol);
        warn(`${item.symbol}: Abruf ohne Kerze, behalte asOf ${previous.asOf} (${previous.price})`);
        if (Object.values(FUTURES).includes(item.symbol)) keptIndex.set(item.symbol, kept.row.asOf);
      }
      if (hooks.fallbackSymbols && hooks.fallbackSymbols.has(item.symbol)) kept.row.fallback = true;
      if (hooks.rollSymbols && hooks.rollSymbols.has(item.symbol)) kept.row.roll = true;
      built.push(kept.row);
      continue;
    }
    if (hooks.completePending) await hooks.completePending(item);
    const closes = item.rows.map((row) => row.c);
    let d1 = ret(closes, 1), w1 = ret(closes, 5), through = null, overnight = null;
    let basis = CONTINUOUS_FUTURES.has(item.symbol) ? "continuous" : null;
    let settle = null;
    const aligned = hooks.alignFuture ? await hooks.alignFuture(item.symbol, item.rows, bySym.get(FUTURES[item.symbol])) : null;
    const rolled = aligned || !hooks.rollCommodity ? null : await hooks.rollCommodity(item.symbol, item.rows);
    if (rolled && rolled.day) d1 = null;
    if (rolled && rolled.week) w1 = null;
    if (aligned) {
      d1 = aligned.d1;
      w1 = aligned.w1;
      through = aligned.through;
      basis = aligned.basis || basis;
      settle = aligned.settle;
      if (aligned.d1 != null && aligned.indexDay != null && Math.abs(aligned.d1 - aligned.indexDay) > BASIS_LIMIT) d1 = null;
      if (aligned.w1 != null && aligned.indexWeek != null && Math.abs(aligned.w1 - aligned.indexWeek) > BASIS_LIMIT) w1 = null;
      if (aligned.overnight) overnight = { price: r2(aligned.overnight.price, 4), change: r2(aligned.overnight.change, 2), asOf: aligned.overnight.asOf };
    }
    const last = item.rows.at(-1);
    const asOf = dropsOpenCashBar(item.symbol) ? last.d : (last.utc || last.d);
    let fresh = {
      name: item.name, symbol: item.symbol, price: r2(closes.at(-1), 4), d1: r2(d1, 2), w1: r2(w1, 2), asOf,
      ...(item.closeSrc ? { closeSrc: item.closeSrc } : {}),
      ...(item.closeAt ? { closeAt: item.closeAt } : {}),
      ...(item.proxy ? { proxy: item.proxy } : {}),
      ...(basis ? { basis } : {}), ...(settle ? { settle } : {}), ...(through ? { through } : {}), ...(overnight ? { overnight } : {}),
    };
    const indexSym = FUTURES[item.symbol];
    if (indexSym && keptIndex.has(indexSym)) {
      const keptFuture = alignKeptFuture(fresh, previous, keptIndex.get(indexSym));
      if (keptFuture !== fresh) {
        fresh = keptFuture;
        warn(`${item.symbol}: Index ${indexSym} behalten, Woche aus dem gespeicherten Stand bis ${fresh.through}`);
      } else warn(`${item.symbol}: Index ${indexSym} behalten, gespeicherte Woche passt nicht zu ${keptIndex.get(indexSym)}`);
    }
    const kept = preferFreshQuote(fresh, previous);
    if (kept.kept) {
      if (hooks.noteFallback) hooks.noteFallback(item.symbol);
      warn(fresh.asOf === previous.asOf
        ? `${item.symbol}: Stundenschluss ${fresh.price} ersetzt den gespeicherten ${previous.closeSrc}-Schluss ${previous.price} vom ${previous.asOf} nicht`
        : `${item.symbol}: asOf ${fresh.asOf} ist älter als ${previous.asOf} (${previous.price} gegenüber ${fresh.price}), behalte den gespeicherten Stand`);
      if (Object.values(FUTURES).includes(item.symbol)) keptIndex.set(item.symbol, kept.row.asOf);
    }
    if (hooks.fallbackSymbols && hooks.fallbackSymbols.has(item.symbol)) kept.row.fallback = true;
    if (hooks.rollSymbols && hooks.rollSymbols.has(item.symbol)) kept.row.roll = true;
    built.push(kept.row);
  }
  return built;
}
