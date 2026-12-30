// Schema-Prüfung für data.json (grobe Typen + Pflichtfelder). Gibt eine Liste von Fehlern zurück (leer = gültig).
export function validate(d) {
  const e = [], is = (v, t) => (t === "array" ? Array.isArray(v) : t === "object" ? !!v && typeof v === "object" && !Array.isArray(v) : typeof v === t);
  const need = (o, k, t, p = "") => { if (!o || !is(o[k], t)) e.push(`${p}${k}: erwartet ${t}`); return o ? o[k] : undefined; };
  if (!is(d, "object")) return ["data.json ist kein Objekt"];
  const m = need(d, "meta", "object"); need(m, "generated", "string", "meta."); need(m, "demo", "boolean", "meta.");
  const r = need(d, "regime", "object"); need(r, "score", "number", "regime."); need(r, "state", "string", "regime."); need(r, "components", "array", "regime.");
  const h = need(d, "health", "object"); need(h, "score", "number", "health."); need(h, "mas", "object", "health."); need(h, "breadth", "array", "health."); need(h, "series", "array", "health.");
  if (h && h.chart != null) {
    const chart = h.chart, n = Array.isArray(chart.dates) ? chart.dates.length : 0;
    if (n < 30 || ["o", "h", "l", "c", "v"].some((k) => !Array.isArray(chart[k]) || chart[k].length !== n) || chart.dates.some((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day))) e.push("health.chart unvollständig");
  }
  if (h && h.tape != null) {
    const tape = h.tape, n = Array.isArray(tape.dates) ? tape.dates.length : 0;
    if (n < 20 || ["ema10", "ema21", "sma50", "sma200", "mco", "hl", "etfSma50", "etfCount"].some((k) => !Array.isArray(tape[k]) || tape[k].length !== n)) e.push("health.tape unvollständig");
  }
  if (r && r.rspVsSpy != null && typeof r.rspVsSpy !== "number") e.push("regime.rspVsSpy");
  for (const k of ["narratives", "opportunities", "screener"]) need(d, k, "array");
  // scan bleibt nur für ältere Archive gültig. Neue Stände tragen die Setup-Felder am Universum.
  if (d.scan != null && (!Array.isArray(d.scan) || d.scan.some((row) => !row || typeof row.ticker !== "string" || !Number.isFinite(row.close)))) e.push("scan: erwartet Titel mit Kurs");
  const q = need(d, "quotes", "object"); for (const g of ["us", "global", "cmdty"]) {
    const rows = need(q, g, "array", "quotes.");
    if (!Array.isArray(rows)) continue;
    rows.forEach((row, i) => {
      if (row && row.overnight != null && (!is(row.overnight, "object") || !Number.isFinite(row.overnight.price) || !Number.isFinite(row.overnight.change))) e.push(`quotes.${g}[${i}].overnight`);
      if (row && row.through != null && !/^\d{4}-\d{2}-\d{2}$/.test(row.through)) e.push(`quotes.${g}[${i}].through`);
      if (row && row.basis != null && !["contract", "continuous"].includes(row.basis)) e.push(`quotes.${g}[${i}].basis`);
      if (row && row.settle != null && !["16:00", "13:00", "daily"].includes(row.settle)) e.push(`quotes.${g}[${i}].settle`);
      if (row && row.fallback != null && typeof row.fallback !== "boolean") e.push(`quotes.${g}[${i}].fallback`);
      if (row && row.roll != null && typeof row.roll !== "boolean") e.push(`quotes.${g}[${i}].roll`);
      if (row && row.closeSrc != null && !["daily", "hourly", "twelve", "proxy"].includes(row.closeSrc)) e.push(`quotes.${g}[${i}].closeSrc`);
      if (row && row.proxy != null && !["SPY", "QQQ"].includes(row.proxy)) e.push(`quotes.${g}[${i}].proxy`);
      if (row && row.closeAt != null && (typeof row.closeAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(row.closeAt) || !Number.isFinite(Date.parse(row.closeAt)))) e.push(`quotes.${g}[${i}].closeAt`);
    });
  }
  if (is(r && r.score, "number") && (r.score < 0 || r.score > 100)) e.push("regime.score außerhalb 0–100");
  if (is(d.narratives, "array") && !d.narratives.length) e.push("narratives leer");
  if (is(d.opportunities, "array") && !d.opportunities.length) e.push("opportunities leer");
  // Ältere Archive haben weder Herkunft noch Breadth-Coverage.
  if (d.history != null && !Array.isArray(d.history)) e.push("history: erwartet array");
  if (Array.isArray(d.history)) d.history.forEach((point, i) => {
    const p = `history[${i}].`;
    if (!is(point, "object")) { e.push(`${p}erwartet Objekt`); return; }
    if (point.source != null && !["live", "backfill"].includes(point.source)) e.push(`${p}source: unbekannte Herkunft`);
    if (point.method != null && (!Number.isInteger(point.method) || point.method < 1)) e.push(`${p}method: erwartet positive Ganzzahl`);
    if ((point.source != null && point.health === undefined) ||
        (point.health != null && (!Number.isFinite(point.health) || point.health < 0 || point.health > 100))) {
      e.push(`${p}health: erwartet null oder Zahl von 0 bis 100`);
    }
    if (point.healthBreadth != null) {
      const { sma50, sma200, total } = point.healthBreadth;
      if (![sma50, sma200, total].every((v) => Number.isInteger(v) && v >= 0) || sma50 > total || sma200 > total) {
        e.push(`${p}healthBreadth: ungültige Abdeckung`);
      }
    }
  });
  if (is(d.martin, "object")) for (const k of ["leader", "potent", "premarket", "mega", "etfs"]) if (!Array.isArray(d.martin[k])) e.push(`martin.${k}: erwartet array`);
  if (d.meta && d.meta.holidays != null && (!Array.isArray(d.meta.holidays) || d.meta.holidays.some((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day)))) e.push("meta.holidays: erwartet Datumsliste");
  if (d.meta) for (const key of ["quoteExtra", "quoteMiss", "quoteFallback", "quoteRoll", "sectionFallback"]) {
    if (d.meta[key] != null && (!Number.isInteger(d.meta[key]) || d.meta[key] < 0)) e.push(`meta.${key}: erwartet Zahl ab 0`);
  }
  if (d.meta && d.meta.sectionKept != null && (!Array.isArray(d.meta.sectionKept) || d.meta.sectionKept.some((name) => typeof name !== "string"))) e.push("meta.sectionKept: erwartet Namensliste");
  if (d.meta && d.meta.quoteSymbols != null) {
    const flags = d.meta.quoteSymbols;
    if (!is(flags, "object")) e.push("meta.quoteSymbols");
    else for (const key of ["fallback", "roll"]) if (flags[key] != null && (!Array.isArray(flags[key]) || flags[key].some((symbol) => typeof symbol !== "string"))) e.push(`meta.quoteSymbols.${key}`);
  }
  if (d.crypto != null && (!is(d.crypto, "object") || !Array.isArray(d.crypto.coins))) e.push("crypto.coins: erwartet array");
  if (d.crypto && d.crypto.desk != null && (!is(d.crypto.desk, "object") || !Array.isArray(d.crypto.desk.assets))) e.push("crypto.desk.assets: erwartet array");
  if (d.crypto && d.crypto.desk && d.crypto.desk.brief != null) {
    const brief = d.crypto.desk.brief;
    if (!is(brief, "object") || typeof brief.summary !== "string" || !Array.isArray(brief.news) || !Array.isArray(brief.breadth)) e.push("crypto.desk.brief: erwartet summary, news und breadth");
    if (is(brief, "object") && brief.onchain != null && (!is(brief.onchain, "object") || typeof brief.onchain.note !== "string" || !Array.isArray(brief.onchain.gaps))) e.push("crypto.desk.brief.onchain: erwartet note und gaps");
  }
  if (d.macro != null && (!is(d.macro, "object") || !Array.isArray(d.macro.tiles) || typeof d.macro.summary !== "string")) e.push("macro: erwartet tiles und summary");
  if (d.universe != null && !Array.isArray(d.universe)) e.push("universe: erwartet array");
  if (Array.isArray(d.universe)) d.universe.forEach((row, i) => {
    if (!row || typeof row.ticker !== "string") { e.push(`universe[${i}]: erwartet Titel mit ticker`); return; }
    if (row.adr == null && row.perf6m == null && row.rs == null) return;
    if (!("adr" in row) || !("dv" in row) || !("perf6m" in row) || typeof row.stack !== "boolean" || row.price == null) e.push(`universe[${i}]: Setup ohne ADR, Umsatz, 6M oder EMA-Stapel`);
    for (const key of ["adr", "dv", "perf6m", "rs", "price"]) if (row[key] != null && !Number.isFinite(row[key])) e.push(`universe[${i}].${key}`);
  });
  if (d.momentumMap != null) {
    if (!is(d.momentumMap, "object") || !Array.isArray(d.momentumMap.points)) e.push("momentumMap.points");
    if (d.momentumMap.xDomain != null && !(Number.isFinite(d.momentumMap.xDomain.min) && Number.isFinite(d.momentumMap.xDomain.max) && d.momentumMap.xDomain.step > 0)) e.push("momentumMap.xDomain");
    if (d.momentumMap.yDomain != null && !(Number.isFinite(d.momentumMap.yDomain.min) && Number.isFinite(d.momentumMap.yDomain.max) && d.momentumMap.yDomain.step > 0)) e.push("momentumMap.yDomain");
    if (Array.isArray(d.momentumMap.points)) d.momentumMap.points.forEach((point, i) => {
      if (!point || typeof point.symbol !== "string" || !Number.isFinite(point.x) || !Number.isFinite(point.y)) e.push(`momentumMap.points[${i}]`);
      if (point && point.trail != null && (!Array.isArray(point.trail) || point.trail.some((step) => !step || !Number.isFinite(step.x) || !Number.isFinite(step.y)))) e.push(`momentumMap.points[${i}].trail`);
    });
  }
  if (d.episodic != null) {
    const backtest = d.episodic.backtest;
    if (!is(d.episodic, "object") || !is(backtest, "object")) e.push("episodic.backtest fehlt");
    else for (const key of ["video", "qulla"]) if (!backtest[key] || !Number.isInteger(backtest[key].n) || backtest[key].n < 0) e.push(`episodic.backtest.${key}.n`);
  }
  return e;
}
