// Episodic Pivot aus Tageskerzen.
// Das Video filtert eine Kurslücke von mindestens 10 % und handelt den Ausbruch
// über das Hoch der ersten Kerze, mit Stop unter ihrem Tief.
// Zusätze dieser Seite als Näherung: Volumen ≥ 2× und Stop ≤ 1,5× ADR.
// Kullamägi nennt im Blog kein Zahlenlimit, nur „big volume“ und den Stop am Tagestief.
// Tagesdaten ersetzen die
// 30-Minuten-Kerze. Dieselbe Sitzung, die Einstieg und Stop berührt, zählt als Stop.
// Liegt die Eröffnung hinter dem Stop, wird dort ausgestoppt, auch unter −1R.
// Fehlt die restliche Haltedauer, bleibt der Trade offen und zählt nicht.

const round = (value, digits = 1) => value == null || !Number.isFinite(value) ? null : +value.toFixed(digits);

function mean(values) {
  const nums = values.filter((value) => Number.isFinite(value));
  return nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null;
}

function daysApart(a, b) {
  const left = Date.parse(a + "T00:00:00Z");
  const right = Date.parse(b + "T00:00:00Z");
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  return Math.abs(left - right) / 86400000;
}

function earningsNear(earnings, ticker, date) {
  const hit = earnings && earnings[ticker];
  if (!hit || !hit.date) return false;
  const apart = daysApart(hit.date, date);
  return apart != null && apart <= 3;
}

function summarize(trades) {
  const open = trades.filter((trade) => !Number.isFinite(trade.r)).length;
  trades = trades.filter((trade) => Number.isFinite(trade.r));
  const wins = trades.filter((trade) => trade.r > 0);
  const losses = trades.filter((trade) => trade.r <= 0);
  const avgR = mean(trades.map((trade) => trade.r));
  return {
    n: trades.length,
    open,
    wins: wins.length,
    losses: losses.length,
    winRate: trades.length ? round(wins.length / trades.length * 100, 1) : null,
    avgR: round(avgR, 2),
    per10: round(avgR == null ? null : avgR * 10, 2),
    avgWinR: round(mean(wins.map((trade) => trade.r)), 2),
    avgLossR: round(mean(losses.map((trade) => trade.r)), 2),
    avgMfe: round(mean(trades.map((trade) => trade.mfe)), 2)
  };
}

function stopFill(bar, stop) {
  return bar.o <= stop ? bar.o : stop;
}

const COST_R = 0.1;

function tradeOf(rows, index, event, hold) {
  const day = rows[index];
  const next = rows[index + 1];
  if (!next || !(next.h >= day.h)) return null;
  const fill = next.o >= day.h ? next.o : day.h;
  const risk = fill - day.l;
  if (!(risk > 0)) return null;
  const asR = (price) => round((price - fill) / risk - COST_R, 2);
  const stopped = (bar, days, peak) => {
    const exit = stopFill(bar, day.l);
    return { ...event, fill: round(fill, 2), exit: round(exit, 2), r: asR(exit), mfe: peak == null ? 0 : asR(peak), days, reason: "stop" };
  };
  if (next.l <= day.l) return stopped(next, 1, null);
  const needed = index + hold;
  let peak = next.h;
  const last = Math.min(rows.length - 1, needed);
  for (let k = index + 2; k <= last; k++) {
    if (rows[k].l <= day.l) return stopped(rows[k], k - (index + 1), peak);
    peak = Math.max(peak, rows[k].h);
  }
  if (needed > rows.length - 1) return { ...event, fill: round(fill, 2), r: null, mfe: asR(peak), days: last - (index + 1), reason: "offen" };
  const exit = rows[needed].c;
  return {
    ...event,
    fill: round(fill, 2),
    exit: round(exit, 2),
    r: asR(exit),
    mfe: asR(peak),
    days: needed - (index + 1),
    reason: "zeit"
  };
}

export function scanEpisodic(seriesList, options = {}) {
  const gapMin = options.gapMin ?? 10;
  const volMin = options.volMin ?? 2;
  const adrMultiple = options.adrMultiple ?? 1.5;
  const hold = options.hold ?? 10;
  const recentSessions = options.recentSessions ?? 40;
  const events = [];
  const video = [];
  const qulla = [];
  const longer = [20, 40].map((sessions) => ({ sessions, video: [], qulla: [] }));
  const gapsByDate = new Map();
  for (const series of seriesList || []) {
    const rows = series.rows || [];
    for (let i = 21; i < rows.length; i++) {
      const prev = rows[i - 1];
      const day = rows[i];
      if (!(day.o > 0) || !(prev.c > 0) || !(day.h > day.l) || !(day.c > 0)) continue;
      const gap = (day.o / prev.c - 1) * 100;
      if (!gapsByDate.has(day.d)) gapsByDate.set(day.d, []);
      gapsByDate.get(day.d).push(gap);
      if (gap < gapMin) continue;
      const volBase = mean(rows.slice(i - 20, i).map((row) => row.v || 0));
      const volX = volBase > 0 ? day.v / volBase : null;
      const adr = mean(rows.slice(i - 20, i).map((row) => (row.h - row.l) / row.c * 100));
      const anchor = rows[i - 63] || rows[0];
      const prior63 = anchor && anchor.c > 0 ? (prev.c / anchor.c - 1) * 100 : null;
      const riskPct = (day.h - day.l) / day.h * 100;
      const wide = adr > 0 && riskPct > adr * adrMultiple;
      const liquid = volX != null && volX >= volMin;
      const base = prior63 == null || prior63 > -25;
      const sessionsAgo = rows.length - 1 - i;
      const event = {
        ticker: series.t,
        name: series.name || series.t,
        theme: series.theme || "",
        date: day.d,
        gap: round(gap),
        volX: round(volX),
        adr: round(adr),
        prior63: round(prior63),
        buy: round(day.h, 2),
        sell: round(day.l, 2),
        riskPct: round(riskPct),
        wide,
        liquid,
        base,
        earnings: earningsNear(options.earnings, series.t, day.d),
        fresh: sessionsAgo <= 1
      };
      if (sessionsAgo <= recentSessions) events.push(event);
      const taken = tradeOf(rows, i, event, hold);
      if (!taken) continue;
      video.push(taken);
      if (liquid && !wide && event.base) qulla.push(taken);
      for (const bucket of longer) {
        const held = tradeOf(rows, i, event, bucket.sessions);
        if (!held) continue;
        bucket.video.push(held);
        if (liquid && !wide && event.base) bucket.qulla.push(held);
      }
    }
  }
  const marketDates = [];
  for (const [date, gaps] of gapsByDate) {
    const big = gaps.filter((value) => value >= gapMin).length;
    const sorted = [...gaps].sort((a, b) => a - b);
    const mid = sorted[Math.floor(sorted.length / 2)] ?? 0;
    if (gaps.length >= 8 && (big >= 8 || mid >= 4)) marketDates.push({ date, names: big, median: round(mid) });
  }
  const market = new Set(marketDates.map((day) => day.date));
  for (const event of [...events, ...video]) event.market = market.has(event.date);
  for (let i = qulla.length - 1; i >= 0; i--) if (qulla[i].market) qulla.splice(i, 1);
  for (const bucket of longer) {
    for (const trade of bucket.video) trade.market = market.has(trade.date);
    for (let i = bucket.qulla.length - 1; i >= 0; i--) if (bucket.qulla[i].market) bucket.qulla.splice(i, 1);
  }
  events.sort((a, b) => b.date.localeCompare(a.date) || b.gap - a.gap);
  const shown = events.filter((event) => !event.market);
  const latest = [...video].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  return {
    gapMin,
    volMin,
    adrMultiple,
    hold,
    recent: shown.slice(0, 25),
    marketDays: marketDates.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    backtest: {
      costR: COST_R,
      sessions: Math.max(0, ...((seriesList || []).map((series) => (series.rows || []).length))),
      survivorsOnly: true,
      video: summarize(video),
      qulla: summarize(qulla),
      longer: longer.map((bucket) => ({ sessions: bucket.sessions, video: summarize(bucket.video), qulla: summarize(bucket.qulla) }))
    },
    samples: latest
  };
}
