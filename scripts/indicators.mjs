export function ema(values, n) {
  if (!Array.isArray(values) || values.length < n) return null;
  const k = 2 / (n + 1);
  let seed = 0;
  for (let i = 0; i < n; i++) seed += values[i];
  let value = seed / n;
  for (let i = n; i < values.length; i++) value = values[i] * k + value * (1 - k);
  return value;
}

export function sma(values, n) {
  if (!Array.isArray(values) || values.length < n) return null;
  let sum = 0;
  for (let i = values.length - n; i < values.length; i++) sum += values[i];
  return sum / n;
}

export function atr14(rows) {
  if (!rows || rows.length < 2) return null;
  let value = null;
  for (let i = 1; i < rows.length; i++) {
    const tr = Math.max(rows[i].h - rows[i].l, Math.abs(rows[i].h - rows[i - 1].c), Math.abs(rows[i].l - rows[i - 1].c));
    value = value == null ? tr : (value * 13 + tr) / 14;
  }
  return value;
}

export function ret(closes, n) {
  if (!closes || closes.length <= n) return null;
  const past = closes[closes.length - 1 - n];
  const last = closes[closes.length - 1];
  if (!(past > 0) || !(last > 0)) return null;
  return (last / past - 1) * 100;
}

export function rankRs(list) {
  const ranked = list.filter((row) => Number.isFinite(row.perf));
  const sorted = [...ranked].sort((a, b) => a.perf - b.perf || String(a.t).localeCompare(String(b.t)));
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && sorted[j].perf === sorted[i].perf) j++;
    const average = (i + 1 + j) / 2;
    const rs = Math.round(average / ranked.length * 100);
    for (let k = i; k < j; k++) sorted[k].rs = rs;
    i = j;
  }
  for (const row of list) if (!Number.isFinite(row.perf)) row.rs = null;
  return list;
}

export function meanFinite(values) {
  const nums = (Array.isArray(values) ? values : []).filter((value) => Number.isFinite(value));
  return nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null;
}

export function coveredPct(list, known, pass) {
  const rows = list.filter(known);
  if (!rows.length) return null;
  return Math.round(rows.filter(pass).length / rows.length * 100);
}
