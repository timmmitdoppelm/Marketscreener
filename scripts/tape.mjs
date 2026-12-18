// Breite über die Sitzungen: Anteil über den Durchschnitten, Universum-McClellan
// (EMA19 minus EMA39 der täglichen Anstiege minus Rückgänge) und 20-Tage-Hoch/Tief.
function round1(value) {
  return value == null || !Number.isFinite(+value) ? null : +(+value).toFixed(1);
}

export function rolling(values, n, kind) {
  const out = new Array(values.length).fill(null);
  if (kind === "sma") {
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= n) sum -= values[i - n];
      if (i >= n - 1) out[i] = sum / n;
    }
    return out;
  }
  if (values.length < n) return out;
  const k = 2 / (n + 1);
  let seed = 0;
  for (let i = 0; i < n; i++) seed += values[i];
  let value = seed / n;
  out[n - 1] = value;
  for (let i = n; i < values.length; i++) {
    value = values[i] * k + value * (1 - k);
    out[i] = value;
  }
  return out;
}

export function tracks(rows) {
  const closes = rows.map((row) => row.c);
  const ema10 = rolling(closes, 10, "ema"), ema20 = rolling(closes, 20, "ema"), ema21 = rolling(closes, 21, "ema");
  const sma50 = rolling(closes, 50, "sma"), sma200 = rolling(closes, 200, "sma");
  const map = new Map();
  for (let i = 0; i < rows.length; i++) {
    const prior = i >= 20 ? rows.slice(i - 20, i) : null;
    const hi = prior ? Math.max(...prior.map((row) => row.h)) : null;
    const lo = prior ? Math.min(...prior.map((row) => row.l)) : null;
    map.set(rows[i].d, {
      c: rows[i].c, prev: i ? rows[i - 1].c : null,
      ema10: ema10[i], ema20: ema20[i], ema21: ema21[i], sma50: sma50[i], sma200: sma200[i],
      nh: hi != null && rows[i].h > hi, nl: lo != null && rows[i].l < lo
    });
  }
  return map;
}

function share(maps, date, key) {
  let known = 0, pass = 0;
  for (const map of maps) {
    const row = map.get(date);
    if (!row || !Number.isFinite(row[key])) continue;
    known += 1;
    if (row.c > row[key]) pass += 1;
  }
  return known ? Math.round(pass / known * 100) : null;
}

export function buildTape(stocks, etfs, dates, longRows = new Map()) {
  const stockList = (Array.isArray(stocks) ? stocks : []).filter((series) => series && Array.isArray(series.rows));
  const etfList = (Array.isArray(etfs) ? etfs : []).filter((series) => series && Array.isArray(series.rows));
  const days = Array.isArray(dates) ? dates : [];
  const longs = longRows instanceof Map ? longRows : new Map();
  const stockMaps = stockList.map((series) => {
    const map = tracks(series.rows);
    const longer = longs.get(series.t);
    if (!longer) return map;
    const extra = tracks(longer);
    for (const [day, row] of map) {
      const fromLong = extra.get(day);
      if (fromLong && fromLong.sma200 != null) row.sma200 = fromLong.sma200;
    }
    return map;
  });
  const etfMaps = etfList.map((series) => tracks(series.rows));
  const nets = days.map((date) => {
    let adv = 0, dec = 0, highs = 0, lows = 0, participants = 0;
    for (const map of stockMaps) {
      const row = map.get(date);
      if (!row) continue;
      if (Number.isFinite(row.prev)) {
        participants += 1;
        if (row.c > row.prev) adv += 1;
        else if (row.c < row.prev) dec += 1;
      }
      if (row.nh) highs += 1;
      if (row.nl) lows += 1;
    }
    return { net: adv - dec, hl: participants ? highs - lows : null };
  });
  const fast = rolling(nets.map((row) => row.net), 19, "ema");
  const slow = rolling(nets.map((row) => row.net), 39, "ema");
  const tape = { dates: [], ema10: [], ema20: [], ema21: [], sma50: [], sma200: [], mco: [], hl: [], etfSma50: [], etfEma20: [], etfCount: [] };
  days.forEach((date, i) => {
    tape.dates.push(date);
    tape.ema10.push(share(stockMaps, date, "ema10"));
    tape.ema20.push(share(stockMaps, date, "ema20"));
    tape.ema21.push(share(stockMaps, date, "ema21"));
    tape.sma50.push(share(stockMaps, date, "sma50"));
    tape.sma200.push(share(stockMaps, date, "sma200"));
    tape.mco.push(fast[i] == null || slow[i] == null ? null : round1(fast[i] - slow[i]));
    tape.hl.push(nets[i].hl);
    tape.etfSma50.push(share(etfMaps, date, "sma50"));
    tape.etfEma20.push(share(etfMaps, date, "ema20"));
    tape.etfCount.push(etfMaps.reduce((n, map) => n + (map.get(date) && Number.isFinite(map.get(date).sma50) ? 1 : 0), 0));
  });
  return tape;
}
