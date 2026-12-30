// Pulse Dashboard – App-Logik (ausgelagert für strikte CSP)
(function(){var g=function(i){var el=document.getElementById(i);return el?parseFloat(el.value)||0:0},o=document.getElementById("rkOut"),implied=document.getElementById("rkImplied"),f=function(v){return v.toFixed(2).replace(".",",")+" %"},one=function(v){return v.toFixed(1).replace(".",",")+" %"};function u(){if(!o)return;o.textContent="Geplant: "+f(g("rkPos")*g("rkStop")/100)+" des Kontos · bei Gap: "+f(g("rkPos")*g("rkGap")/100);if(!implied)return;var stop=g("rkStop"),risk=g("rkRisk");if(!(stop>0)){implied.textContent="Aus Risiko und Stop ergibt sich eine Position von —";return}var pos=risk/stop*100,note="Aus Risiko und Stop ergibt sich eine Position von "+one(pos)+" des Kontos";if(pos>35)note+=" · über 35 % (Luk-Short-Cap, C)";else if(pos>30)note+=" · über 30 % overnight (Qullamaggie, P)";implied.textContent=note}["rkPos","rkStop","rkGap","rkRisk"].forEach(function(i){var el=document.getElementById(i);if(el)el.addEventListener("input",u)});u()})();

(function () {
  "use strict";

  // GitHub Pages kann frame-ancestors nicht als Header setzen. Im fremden Rahmen bleibt die Seite leer.
  if (window.top !== window.self) {
    const note = document.createElement("p");
    note.id = "frameBlock";
    note.setAttribute("role", "alert");
    note.textContent = "Diese Seite lässt sich nicht in einem fremden Rahmen öffnen. Öffne sie direkt im Browser.";
    document.body.replaceChildren(note);
    return;
  }

  // ═══════════════════════════════════════════════════════════
  // FALLBACK DATA + STRUCTURE
  // ═══════════════════════════════════════════════════════════
  const FALLBACK = {
    executive: {
      regime: { score: 49, state: "SELECTIVE" },
      health: { score: 46, state: "FRAGILE · REPAIRING" },
      narratives: { emerging: 0, active: 3, fading: 10 },
      opportunities: { fresh: 4, leaders: 87, resets: 56, extended: 24 }
    },
    changes: [
      { tag: "REGIME", text: "Market Regime: DEFENSIVE → SELECTIVE" },
      { tag: "QQQ", text: "QQQ Health: RISK OFF → FRAGILE · REPAIRING" },
      { tag: "NARRATIVE", text: "Semiconductors: Momentum ACCELERATING" }
    ],
    regime: {
      score: 49, state: "SELECTIVE", delta: 4,
      components: [
        { name: "Breadth", value: 52 },
        { name: "Momentum", value: 48 },
        { name: "Narratives", value: 41 }
      ],
      tacticalMap: [
        { min: 80, level: "strong-offensive" },
        { min: 65, level: "offensive" },
        { min: 45, level: "selective" },
        { min: 30, level: "defensive" },
        { min: 0, level: "risk-off" }
      ]
    },
    health: {
      score: 46, state: "FRAGILE", modifiers: ["REPAIRING"],
      mas: { ema10: 512.4, ema20: 508.1, sma50: 498.7, sma200: 465.2, distEma10: 1.2, distEma20: 2.1, atr14: 8.4, atrExtension: 1.8 },
      breadth: [
        { label: "> EMA10", pct: 58 }, { label: "> EMA20", pct: 51 },
        { label: "> SMA50", pct: 47 }, { label: "> SMA200", pct: 62 }
      ]
    },
    narratives: [
      { name: "Semiconductors", strength: 78, thrust: 12.4, status: "Active", members: 24 },
      { name: "AI Infrastructure", strength: 71, thrust: 9.8, status: "Active", members: 18 },
      { name: "Cybersecurity", strength: 64, thrust: 5.2, status: "Active", members: 14 },
      { name: "Software / SaaS", strength: 42, thrust: -1.1, status: "Fading", members: 32 },
      { name: "Biotech", strength: 38, thrust: -3.4, status: "Fading", members: 28 },
      { name: "Clean Energy", strength: 31, thrust: -6.2, status: "Fading", members: 22 }
    ],
    opportunities: [
      { ticker: "NVDA", name: "NVIDIA", rs: 92, thrust: 8.4, quality: "Leader", structure: ["Extended"], narrative: "Semiconductors" },
      { ticker: "AVGO", name: "Broadcom", rs: 88, thrust: 6.1, quality: "Leader", structure: ["Extended"], narrative: "Semiconductors" },
      { ticker: "ANET", name: "Arista", rs: 85, thrust: 7.2, quality: "Leader", structure: ["Fresh"], narrative: "AI Infrastructure" },
      { ticker: "CRWD", name: "CrowdStrike", rs: 79, thrust: 4.8, quality: "Leader", structure: [], narrative: "Cybersecurity" },
      { ticker: "PANW", name: "Palo Alto", rs: 74, thrust: 3.1, quality: "Leader", structure: ["EMA20 Pullback"], narrative: "Cybersecurity" },
      { ticker: "MELI", name: "MercadoLibre", rs: 71, thrust: 2.4, quality: "Leader", structure: ["Reset"], narrative: "Consumer" },
      { ticker: "NET", name: "Cloudflare", rs: 55, thrust: 1.2, quality: "Neutral", structure: ["EMA10 Pullback"], narrative: "Cybersecurity" },
      { ticker: "SNOW", name: "Snowflake", rs: 48, thrust: -0.8, quality: "Neutral", structure: ["Reset"], narrative: "Software / SaaS" },
      { ticker: "DDOG", name: "Datadog", rs: 41, thrust: -2.1, quality: "Laggard", structure: [], narrative: "Software / SaaS" },
      { ticker: "ENPH", name: "Enphase", rs: 28, thrust: -5.4, quality: "Laggard", structure: [], narrative: "Clean Energy" }
    ],
    screener: [
      { ticker: "ANET", close: 412.5, rs1m: 85, atrExt: 3.2, distEma20: -1.4, narrative: "AI Infrastructure" },
      { ticker: "CRWD", close: 378.2, rs1m: 79, atrExt: 2.8, distEma20: 0.6, narrative: "Cybersecurity" },
      { ticker: "PANW", close: 365.1, rs1m: 74, atrExt: 1.9, distEma20: -2.1, narrative: "Cybersecurity" },
      { ticker: "MELI", close: 1984, rs1m: 71, atrExt: 4.1, distEma20: -0.8, narrative: "Consumer" },
      { ticker: "NET", close: 98.4, rs1m: 55, atrExt: 2.4, distEma20: -3.2, narrative: "Cybersecurity" },
      { ticker: "AVGO", close: 178.6, rs1m: 88, atrExt: 6.8, distEma20: 4.2, narrative: "Semiconductors" },
      { ticker: "NVDA", close: 142.3, rs1m: 92, atrExt: 7.4, distEma20: 5.1, narrative: "Semiconductors" }
    ]
  };

  // Symbols for live quotes
  const SYMBOLS = {
    us: [
      { symbol: "^GSPC", name: "S&P 500" },
      { symbol: "^IXIC", name: "Nasdaq Composite" },
      { symbol: "^DJI", name: "Dow Jones" },
      { symbol: "^RUT", name: "Russell 2000" },
      { symbol: "QQQ", name: "QQQ" },
      { symbol: "ES=F", name: "ES Future" },
      { symbol: "NQ=F", name: "NQ Future" }
    ],
    global: [
      { symbol: "^GDAXI", name: "DAX 40" },
      { symbol: "^FCHI", name: "CAC 40" },
      { symbol: "^FTSE", name: "FTSE 100" },
      { symbol: "^N225", name: "Nikkei 225" },
      { symbol: "^HSI", name: "Hang Seng" },
      { symbol: "EWG", name: "Germany ETF" }
    ],
    cmdty: [
      { symbol: "GC=F", name: "Gold" },
      { symbol: "SI=F", name: "Silber" },
      { symbol: "CL=F", name: "WTI Crude" },
      { symbol: "EURUSD=X", name: "EUR/USD" }
    ]
  };

  let DATA = JSON.parse(JSON.stringify(FALLBACK));
  let liveQuotes = { us: [], global: [], crypto: [], cmdty: [] };

  // ═══════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  function fmtDay(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? `${Number(m[3])}.${Number(m[2])}.` : String(iso || "");
  }
  function fmtPct(v, d = 2) {
    if (v == null || isNaN(v)) return "—";
    return (v > 0 ? "+" : "") + Number(v).toFixed(d).replace(".", ",") + "%";
  }
  function pctClass(v, invert = false) {
    const x = invert ? -v : v;
    if (x > 0) return "pos";
    if (x < 0) return "neg";
    return "muted";
  }
  function fmtPrice(v, dec) {
    if (v == null || isNaN(v)) return "—";
    const d = dec ?? (Math.abs(v) < 1 ? 4 : 2);
    return Number(v).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtNum(v) {
    if (v == null || isNaN(v)) return "—";
    return Number(v).toLocaleString("de-DE");
  }
  function asNum(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isFinite(n) ? n : null; }
    return null;
  }
  function fixed(v, digits) {
    const n = asNum(v);
    return n == null ? null : n.toFixed(digits);
  }
  const sym = () => (calcCcy === "USD" ? "$" : "€");

  // ═══════════════════════════════════════════════════════════
  // LIVE DATA FETCH – Yahoo + CoinGecko + alternative.me + optional Finnhub
  // ═══════════════════════════════════════════════════════════
  function getFinnhubKey() {
    try { return localStorage.getItem("pulse_finnhub") || ""; } catch { return ""; }
  }
  function getGeminiKey() {
    try { return (localStorage.getItem("pulse_gemini") || "").trim(); } catch { return ""; }
  }
  function apiStatusText() {
    const finnhub = getFinnhubKey() ? "Finnhub-Key aktiv" : "Kein Finnhub-Key";
    const gemini = getGeminiKey() ? "Gemini-Key aktiv, der Chat fragt das Internet" : "Kein Gemini-Key, der Chat bleibt beim Datenstand";
    return finnhub + " · " + gemini + " (nur lokal)";
  }

  async function fetchFinnhubQuote(symbol) {
    const key = getFinnhubKey();
    if (!key) return { ok: false };
    try {
      const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) return { ok: false };
      const j = await r.json();
      if (j.c == null || j.c === 0) return { ok: false };
      const d1 = j.dp != null ? j.dp : (j.pc ? ((j.c - j.pc) / j.pc) * 100 : null);
      return { price: j.c, d1, w1: null, ok: true, src: "finnhub" };
    } catch { return { ok: false }; }
  }

  async function fetchYahoo(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=10d`;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return { ok: false };
      const j = await r.json();
      const res = j?.chart?.result?.[0];
      if (!res) return { ok: false };
      const meta = res.meta || {};
      const closes = res.indicators?.quote?.[0]?.close || [];
      const valid = closes.filter((c) => Number.isFinite(c) && c > 0);
      const last = meta.regularMarketPrice ?? valid[valid.length - 1];
      if (!Number.isFinite(last) || last <= 0) return { ok: false };
      const prev = valid.length >= 2 ? valid[valid.length - 2] : meta.chartPreviousClose;
      const weekAgo = valid.length >= 6 ? valid[valid.length - 6] : null;
      const d1 = prev ? ((last - prev) / prev) * 100 : meta.regularMarketChangePercent ?? null;
      const w1 = weekAgo ? ((last - weekAgo) / weekAgo) * 100 : null;
      return { price: last, d1, w1, ok: true, src: "yahoo" };
    } catch { return { ok: false }; }
  }

  async function fetchQuote(symbol) {
    // Prefer Finnhub for plain US tickers when key present
    if (getFinnhubKey() && /^[A-Z]{1,5}$/.test(symbol)) {
      const f = await fetchFinnhubQuote(symbol);
      if (f.ok) return f;
    }
    return fetchYahoo(symbol);
  }

  async function fetchCrypto() {
    const names = { bitcoin: "Bitcoin (BTC)", ethereum: "Ethereum (ETH)", solana: "Solana (SOL)" };
    try {
      const r = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana&price_change_percentage=24h,7d", { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error("cg");
      return (await r.json()).map((c) => ({ name: names[c.id] || c.name, price: c.current_price, d1: c.price_change_percentage_24h, w1: c.price_change_percentage_7d_in_currency }));
    } catch { return []; }
  }

  async function fetchFearGreed() {
    try {
      const r = await fetch("https://api.alternative.me/fng/?limit=1", { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error("fng");
      const j = await r.json();
      const d = j?.data?.[0];
      if (!d) throw new Error("empty");
      return { value: parseInt(d.value, 10), label: d.value_classification, ok: true };
    } catch {
      return { value: null, label: "—", ok: false };
    }
  }

  // US 23/5 (ab 2026-12-06): So 21:00 ET → Fr 20:00 ET, Pause 20:00–21:00 ET (Mo–Do). Core 09:30–16:00 unverändert.
  // HOL ist nur der Fallback, bevor data.json da ist. Danach gilt meta.holidays.
  let activeHol;
  const HOL = ["2026-01-01","2026-01-19","2026-02-16","2026-04-03","2026-05-25","2026-06-19","2026-07-03","2026-09-07","2026-11-26","2026-12-25","2027-01-01","2027-01-18","2027-02-15","2027-03-26","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-12-24","2028-01-17","2028-02-21","2028-04-14","2028-05-29","2028-06-19","2028-07-04","2028-09-04","2028-11-23","2028-12-25","2029-01-01","2029-01-15","2029-02-19","2029-03-30","2029-05-28","2029-06-19","2029-07-04","2029-09-03","2029-11-22","2029-12-25","2030-01-01","2030-01-21","2030-02-18","2030-04-19","2030-05-27","2030-06-19","2030-07-04","2030-09-02","2030-11-28","2030-12-25","2031-01-01","2031-01-20","2031-02-17","2031-04-11","2031-05-26","2031-06-19","2031-07-04","2031-09-01","2031-11-27","2031-12-25","2032-01-01","2032-01-19","2032-02-16","2032-03-26","2032-05-31","2032-06-18","2032-07-05","2032-09-06","2032-11-25","2032-12-24"];
  function nextNyYmd(ymd) {
    const [year, month, day] = ymd.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  }
  function nyParts(now = new Date()) {
    return Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  }
  function nyDowMins(now = new Date()) {
    const pt = nyParts(now);
    const day = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[pt.weekday];
    const mins = +pt.hour * 60 + +pt.minute;
    const ymd = `${pt.year}-${pt.month}-${pt.day}`;
    return { pt, day, mins, ymd };
  }
  /** Kalender-Feiertag (volle US-Börsenschließung). */
  activeHol = HOL;
  function isHolidayYmd(ymd) {
    return activeHol.includes(ymd);
  }
  function isUsHoliday(now = new Date()) {
    return isHolidayYmd(nyDowMins(now).ymd);
  }
  /**
   * 23/5-Fenster aktiv? (nicht Wochenend-Lücke Fr 20:00–So 21:00, nicht Feiertag)
   * Sonntag ab 21:00 ET zählt als Handelsperiode (Overnight).
   */
  function isUsExtendedWeek(now = new Date()) {
    if (isUsHoliday(now)) return false;
    const { day, mins, ymd } = nyDowMins(now);
    if (day === 6) return false; // Samstag
    if (day === 5 && mins >= 20 * 60) return false; // Fr ab 20:00
    if (day === 0 && mins < 21 * 60) return false; // So vor 21:00
    if (mins >= 20 * 60 && isHolidayYmd(nextNyYmd(ymd))) return false; // keine Overnight-Session in einen Feiertag
    return true;
  }
  /** Alias für Banner/Verify: erweiterte Handelswoche statt nur Mo–Fr Kalendertag. */
  function isUsTradingDay(now = new Date()) {
    return isUsExtendedWeek(now);
  }
  /** Session-Phase für UI (23/5). */
  function usSessionPhase(now = new Date()) {
    const { day, mins, ymd } = nyDowMins(now);
    if (isHolidayYmd(ymd)) return { state: "Closed", detail: "US-Feiertag", tone: "muted" };
    // Wochenend-Lücke
    if (day === 6 || (day === 5 && mins >= 20 * 60) || (day === 0 && mins < 21 * 60)) {
      return { state: "Closed", detail: "Wochenende (23/5: So 21:00–Fr 20:00 ET)", tone: "muted" };
    }
    if (mins >= 20 * 60 && isHolidayYmd(nextNyYmd(ymd))) {
      return { state: "Closed", detail: "Vor einem US-Feiertag", tone: "muted" };
    }
    // Tägliche Maintenance-Pause Mo–Do 20:00–21:00
    if (day >= 1 && day <= 4 && mins >= 20 * 60 && mins < 21 * 60) {
      return { state: "Pause", detail: "Wartung 20:00–21:00 ET", tone: "yellow" };
    }
    // Overnight 21:00–24:00 und 00:00–04:00
    if (mins >= 21 * 60 || mins < 4 * 60) {
      return { state: "Overnight", detail: "21:00–04:00 ET (23/5, Limit-Orders)", tone: "yellow" };
    }
    if (mins >= 4 * 60 && mins < 9 * 60 + 30) {
      return { state: "Pre-Market", detail: "04:00–09:30 ET", tone: "yellow" };
    }
    if (mins >= 9 * 60 + 30 && mins < 16 * 60) {
      return { state: "OPEN", detail: "Core 09:30–16:00 ET", tone: "accent" };
    }
    if (mins >= 16 * 60 && mins < 20 * 60) {
      return { state: "After-Hours", detail: "16:00–20:00 ET", tone: "yellow" };
    }
    return { state: "Closed", detail: "Außerhalb der Session", tone: "muted" };
  }
  /** Veraltet-Schwelle: in der 23/5-Woche enger; nur in der Wochenend-Lücke toleranter. */
  function staleHoursLimit(now = new Date()) {
    return isUsExtendedWeek(now) ? 72 : 96;
  }
  function updateSessionClock() {
    const { state, detail, tone } = usSessionPhase();
    const el = $("#sessionState");
    if (el) {
      el.textContent = state;
      el.style.color = tone === "accent" ? "var(--accent)" : tone === "yellow" ? "var(--yellow)" : "var(--text-muted)";
    }
    const det = $("#sessionDetail");
    if (det) det.textContent = detail;
  }

  async function loadToolsData() {
    const [fng, vix] = await Promise.all([fetchFearGreed(), (() => { const v = STATIC_Q?.cmdty.find((x) => x.symbol === "^VIX"); return v && v.price != null ? { ok: true, price: v.price, d1: v.d1 } : fetchYahoo("^VIX"); })()]);
    if (fng.ok) {
      $("#fngValue").textContent = fng.value;
      $("#fngLabel").textContent = fng.label;
      const bar = $("#fngBar");
      if (bar) {
        bar.style.width = fng.value + "%";
        bar.style.background = fng.value < 25 ? "var(--red)" : fng.value < 45 ? "var(--yellow)" : fng.value < 55 ? "var(--text-muted)" : fng.value < 75 ? "var(--accent)" : "var(--red)";
      }
      $("#fngHint").textContent = `alternative.me · ${fng.label}` + (fng.value < 25 || fng.value > 75 ? " · Extremzone (Kontraindikator-Denke, kein Signal)" : "");
    }
    if (vix.ok) {
      $("#vixValue").textContent = fmtPrice(vix.price);
      $("#vixChange").textContent = fmtPct(vix.d1);
      $("#vixChange").className = "tile-state " + pctClass(vix.d1, true);
    }
    updateSessionClock();
  }

  let marketRun = 0;
  async function loadMarketData() {
    const run = ++marketRun, staticQuotes = STATIC_Q, snapshotTime = META.generated;
    const status = $("#statusBar");
    const badge = $("#dataBadge");
    status.textContent = "Lade Marktdaten…";
    badge.className = "badge offline";
    badge.textContent = "LÄDT";

    const mapGroup = async (list) => {
      const out = [];
      for (const item of list) {
        const q = await fetchQuote(item.symbol);
        out.push({ name: item.name, symbol: item.symbol, price: q.ok ? q.price : null, d1: q.ok ? q.d1 : null, w1: q.ok ? q.w1 : null });
        await new Promise((r) => setTimeout(r, 100));
      }
      return out;
    };

    try {
      const [us, global, cmdty, crypto] = await Promise.all([
        staticQuotes ? staticQuotes.us : mapGroup(SYMBOLS.us), staticQuotes ? staticQuotes.global : mapGroup(SYMBOLS.global), staticQuotes ? staticQuotes.cmdty : mapGroup(SYMBOLS.cmdty), fetchCrypto()
      ]);
      if (run !== marketRun) return;
      liveQuotes = { us, global, crypto, cmdty };
      const okCount = [...us, ...global, ...cmdty].filter((x) => x.price != null).length;
      const src = staticQuotes ? "data.json + CoinGecko" : getFinnhubKey() ? "Yahoo + Finnhub + CoinGecko" : "Yahoo + CoinGecko";
      status.textContent = okCount > 0
        ? `${src} · ${okCount} Symbole · ${staticQuotes ? "Datenstand " + berlinStamp(snapshotTime) : "Abruf " + berlinStamp(Date.now())}`
        : "Fallback-Daten (API nicht erreichbar)";
      const total = us.length + global.length + cmdty.length;
      if (okCount === 0) { badge.textContent = "FALLBACK"; }
      else if (staticQuotes && okCount === total) { badge.className = "badge live"; badge.textContent = crypto.length ? "Snapshot + Krypto live" : "Snapshot"; }
      else if (okCount < total) { badge.textContent = "TEILWEISE"; }
      else { badge.className = "badge live"; badge.textContent = staticQuotes ? "Snapshot" : "LIVE"; }
    } catch (e) {
      if (run !== marketRun) return;
      status.textContent = "Fallback-Daten aktiv";
      badge.className = "badge offline";
      badge.textContent = "FALLBACK";
    }
    renderMarketTables();
    await loadToolsData();
  }

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════
  function quoteMarks(r) {
    const bits = [];
    if (r.basis === "contract") bits.push("Kontrakt");
    if (r.basis === "continuous") bits.push("fortlaufend");
    if (r.settle === "13:00") bits.push("Halbtag 13:00");
    if (r.settle === "daily") bits.push("Tageskerze");
    if (r.closeSrc === "proxy") bits.push(r.proxy ? `Proxy ${r.proxy}` : "Proxy");
    return bits;
  }
  function renderTable(id, rows) {
    const tbody = $(`#${id} tbody`);
    if (!tbody) return;
    tbody.innerHTML = rows.map((r) => {
      const inv = r.symbol === "^VIX";
      const settleTitle = r.settle === "13:00" ? "Kassa-Schluss 13:00 ET" : r.settle === "daily" ? "Tageskerze, ohne Kassa-Schluss" : "Kassa-Schluss";
      return `
      <tr>
        <td>${esc(r.name)}${r.asOf ? `<div class="muted" style="font-size:11px;white-space:nowrap">${esc(fmtDay(r.asOf))}</div>` : ""}${quoteMarks(r).map((bit) => `<div class="muted" style="font-size:11px;white-space:nowrap">${esc(bit)}</div>`).join("")}</td>
        <td>${fmtPrice(r.price, /=X$/.test(r.symbol || "") ? 4 : undefined)}${r.overnight ? `<div class="muted" style="font-size:11px">Overnight ${fmtPct(r.overnight.change)}</div>` : ""}</td>
        <td class="${pctClass(r.d1, inv)}">${fmtPct(r.d1)}</td>
        <td class="${pctClass(r.w1, inv)}">${r.w1 != null ? fmtPct(r.w1) : "—"}${r.through ? `<div class="muted" style="font-size:11px;white-space:nowrap" title="${esc(settleTitle)} ${esc(r.through)}">${esc(fmtDay(r.through))}</div>` : ""}</td>
      </tr>`;
    }).join("");
  }

  function renderMarketTables() {
    renderOverviewBoard();
    setTimeout(renderOverviewAnalysis, 0);
    renderTable("tableUS", liveQuotes.us.length ? liveQuotes.us : [
      { name: "S&P 500", price: 6000, d1: 0.4, w1: 1.1 },
      { name: "Nasdaq", price: 19500, d1: 0.6, w1: 1.5 }
    ]);
    renderTable("tableGlobal", liveQuotes.global.length ? liveQuotes.global : [
      { name: "DAX 40", price: 22500, d1: 0.7, w1: 2.0 }
    ]);
    renderTable("tableCrypto", liveQuotes.crypto.length ? liveQuotes.crypto : [{ name: "Keine Daten (CoinGecko nicht erreichbar)", price: null, d1: null, w1: null }]);
    renderTable("tableCmdty", liveQuotes.cmdty.length ? liveQuotes.cmdty : [
      { name: "Gold", price: 2650, d1: 0.3, w1: 1.0 }
    ]);
  }

  function renderExecutive() {
    const N = DATA.narratives, O = DATA.opportunities, cnt = (f) => O.filter(f).length;
    const e = { regime: { score: DATA.regime.score, state: DATA.regime.state },
      health: { score: DATA.health.score, state: DATA.health.state + ((DATA.health.modifiers || []).length ? " · " + DATA.health.modifiers.join(" · ") : "") },
      narratives: { emerging: N.filter((n) => n.status === "Emerging").length, active: N.filter((n) => n.status === "Active").length, fading: N.filter((n) => n.status === "Fading").length },
      opportunities: { fresh: cnt((r) => r.structure.includes("Fresh")), leaders: cnt((r) => r.quality === "Leader"), resets: cnt((r) => r.structure.some((x) => /reset/i.test(x))), extended: cnt((r) => r.structure.includes("Extended")) } };
    $("#execRegimeValue").textContent = e.regime.score;
    $("#execRegimeState").textContent = e.regime.state;
    $("#execHealthValue").textContent = e.health.score;
    $("#execHealthState").textContent = e.health.state;
    $("#execNarrValue").textContent = `${e.narratives.emerging}/${e.narratives.active}/${e.narratives.fading}`;
    $("#execNarrState").textContent = `Emerging ${e.narratives.emerging} · Active ${e.narratives.active} · Fading ${e.narratives.fading}`;
    $("#execOppValue").textContent = `${e.opportunities.fresh}/${e.opportunities.leaders}/${e.opportunities.resets}/${e.opportunities.extended}`;
    $("#execOppState").textContent = `Fresh ${e.opportunities.fresh} · Leaders ${e.opportunities.leaders} · Resets ${e.opportunities.resets} · Extended ${e.opportunities.extended}`;
    $("#changeList").innerHTML = DATA.changes.map((c) =>
      `<li><span class="tag">${esc(c.tag)}</span><span>${esc(c.text)}</span></li>`).join("");
    renderOverviewBoard();
  }

  let qqqRange = "1Y";
  function weekOf(symbol) {
    const live = [...(liveQuotes.us || []), ...(liveQuotes.global || [])].find((r) => r.symbol === symbol && r.w1 != null);
    if (live) return live.w1;
    const row = [...(UNIVERSE || []), ...(DATA.universe || [])].find((r) => (r.ticker === symbol || r.symbol === symbol) && r.w1 != null);
    return row ? row.w1 : null;
  }
  function breadthPct(list, needle) {
    const row = (list || []).find((b) => String(b.label || "").includes(needle));
    return row && Number.isFinite(row.pct) ? row.pct : null;
  }
  function seriesDelta(key, sessions) {
    const hist = (DATA.history || []).filter((h) => Number.isFinite(h[key]));
    if (hist.length <= sessions) return null;
    return hist.at(-1)[key] - hist.at(-(sessions + 1))[key];
  }
  function tapeDelta(key, sessions) {
    const arr = DATA.health && DATA.health.tape ? DATA.health.tape[key] : null;
    if (!arr || arr.length <= sessions) return null;
    const last = arr.at(-1), prev = arr.at(-(sessions + 1));
    if (!Number.isFinite(last) || !Number.isFinite(prev)) return null;
    return last - prev;
  }
  function rangeStart(dates, range) {
    const bars = { "1M": 21, "3M": 63, "6M": 126, "1Y": 252 }[range] || 252;
    const fallback = Math.max(0, dates.length - bars);
    const asOf = dates.at(-1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asOf || ""))) return fallback;
    const end = new Date(`${asOf}T12:00:00Z`);
    if (Number.isNaN(end.getTime())) return fallback;
    let start;
    if (range === "YTD") {
      start = new Date(end);
      start.setUTCMonth(0, 1);
    } else {
      const months = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12 }[range] || 12;
      const day = end.getUTCDate();
      start = new Date(end);
      start.setUTCDate(1);
      start.setUTCMonth(start.getUTCMonth() - months);
      const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
      start.setUTCDate(Math.min(day, last));
    }
    let from = "";
    try { from = start.toISOString().slice(0, 10); } catch { return fallback; }
    const index = dates.findIndex((day) => String(day) >= from);
    return index < 0 ? 0 : index;
  }
  function chartPack() {
    const chart = DATA.health && DATA.health.chart;
    const closes = (DATA.health && DATA.health.series) || [];
    const base = chart && Array.isArray(chart.c) && chart.c.length > 1 && Array.isArray(chart.dates) && chart.dates.length === chart.c.length
      ? chart
      : { dates: closes.map((_, i) => String(i)), c: closes };
    const n = Array.isArray(base.c) ? base.c.length : 0;
    const num = (arr, i, fallback) => {
      const v = arr && arr[i];
      return Number.isFinite(v) ? v : fallback;
    };
    return {
      dates: Array.from({ length: n }, (_, i) => base.dates && base.dates[i] != null ? String(base.dates[i]) : String(i)),
      c: Array.from({ length: n }, (_, i) => num(base.c, i, null)),
      o: Array.from({ length: n }, (_, i) => num(base.o, i, num(base.c, i, null))),
      h: Array.from({ length: n }, (_, i) => num(base.h, i, num(base.c, i, null))),
      l: Array.from({ length: n }, (_, i) => num(base.l, i, num(base.c, i, null))),
      v: Array.from({ length: n }, (_, i) => num(base.v, i, 0)),
    };
  }
  function setSigned(id, value, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.className = pctClass(value);
  }
  function setLevel(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = Number.isFinite(value) ? value.toFixed(1).replace(".", ",") + " %" : "—";
    el.className = !Number.isFinite(value) ? "muted" : value >= 60 ? "pos" : value < 40 ? "neg" : "";
  }
  function emaLine(values, n) {
    const k = 2 / (n + 1), out = new Array(values.length).fill(null);
    let prev = null, seed = 0, count = 0;
    values.forEach((v, i) => {
      if (!Number.isFinite(v)) return;
      count += 1;
      seed += v;
      if (count < n) return;
      prev = prev == null ? seed / n : v * k + prev * (1 - k);
      out[i] = prev;
      seed = 0;
    });
    return out;
  }
  function smaLine(values, n) {
    const out = new Array(values.length).fill(null);
    const window = [];
    let sum = 0, finite = 0;
    values.forEach((v, i) => {
      const x = Number.isFinite(v) ? v : null;
      window.push(x);
      if (x != null) { sum += x; finite += 1; }
      if (window.length > n) {
        const old = window.shift();
        if (old != null) { sum -= old; finite -= 1; }
      }
      if (window.length === n && finite === n) out[i] = sum / n;
    });
    return out;
  }
  function lastFinite(values) {
    for (let i = (values || []).length - 1; i >= 0; i--) if (Number.isFinite(values[i])) return values[i];
    return null;
  }
  function impulseOf(values) {
    const change = values.map((v, i) => i && Number.isFinite(v) && Number.isFinite(values[i - 1]) ? v - values[i - 1] : null);
    const fast = emaLine(change, 19), slow = emaLine(change, 39);
    return fast.map((v, i) => v == null || slow[i] == null ? null : v - slow[i]);
  }
  const LUK_USIC_2025 = [{ m: "Aug", v: 260.3 }, { m: "Sep", v: 581.0 }, { m: "Okt", v: 841.5 }, { m: "Nov", v: 1358.2 }, { m: "Dez", v: 969.8 }];
  const LUK_USIC_2026 = [{ m: "Jul", v: 868.6 }, { m: "Aug", v: 844.5 }, { m: "Sep", v: 785.8 }, { m: "Okt", v: 2115.4 }];
  const QQ_MILESTONES = [{ t: "2011", v: 5e3 }, { t: "Jan 2020", v: 3.5e6 }, { t: "Dez 2020", v: 36e6 }, { t: "Nov 2021", v: 105e6 }, { t: "Mitte 2022", v: 45e6 }];
  function playExpectancy() {
    const out = $("#exOut");
    if (!out) return;
    const p = (parseFloat($("#exWin")?.value) || 0) / 100;
    const w = parseFloat($("#exAvgR")?.value) || 0;
    const lossRaw = $("#exLoss")?.value;
    const loss = lossRaw === "" || lossRaw == null ? 1 : (parseFloat(lossRaw) || 0);
    const n = parseInt($("#exN")?.value, 10) || 10;
    const e = p * w - (1 - p) * loss;
    const be = p > 0 ? ((1 - p) * loss) / p : null;
    const streak = Math.pow(1 - p, n);
    const num = (v, d) => v.toFixed(d).replace(".", ",");
    out.textContent = "Erwartungswert " + (e >= 0 ? "+" : "") + num(e, 2) + "R · Break-even " + (be == null ? "—" : num(be, 2) + "R") + " · P(" + n + " Verluste) " + num(streak * 100, 1) + " %";
    drawPlaybookCharts();
  }
  function drawPlaybookCharts() {
    const css = getComputedStyle(document.body);
    const accent = css.getPropertyValue("--accent").trim() || "#6ee7b7";
    const blue = css.getPropertyValue("--blue").trim() || "#60a5fa";
    const gold = css.getPropertyValue("--gold").trim() || "#e5c07b";
    const muted = css.getPropertyValue("--text-muted").trim() || "#8a8a99";
    const grid = css.getPropertyValue("--border").trim() || "#2a2a32";
    paintCanvas($("#mlUsicChart"), 200, (ctx, w, h) => {
      const groups = [{ name: "2025", rows: LUK_USIC_2025, color: accent }, { name: "2026", rows: LUK_USIC_2026, color: blue }];
      const bars = groups.flatMap((g) => g.rows.map((r) => ({ ...r, color: g.color, year: g.name })));
      const max = Math.max(...bars.map((b) => b.v));
      const left = 36, bottom = 36, top = 12, gap = 6;
      const bw = (w - left - 8 - gap * bars.length) / bars.length;
      ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, h - bottom); ctx.lineTo(w - 4, h - bottom); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = "11px sans-serif"; ctx.textAlign = "right";
      ctx.fillText("0", left - 4, h - bottom); ctx.fillText(String(Math.round(max)), left - 4, top + 8);
      ctx.textAlign = "left"; ctx.fillStyle = accent; ctx.fillText("2025", left + 8, top + 14);
      ctx.fillStyle = blue; ctx.fillText("2026 vorläufig", left + 52, top + 14);
      bars.forEach((b, i) => {
        const x = left + gap + i * (bw + gap);
        const bh = (b.v / max) * (h - bottom - top);
        ctx.fillStyle = b.color;
        ctx.fillRect(x, h - bottom - bh, bw, bh);
        ctx.fillStyle = muted; ctx.textAlign = "center";
        ctx.fillText(b.m, x + bw / 2, h - bottom + 14);
      });
    });
    paintCanvas($("#mlStopChart"), 200, (ctx, w, h) => {
      const gains = [{ g: 25, color: muted }, { g: 50, color: accent }, { g: 75, color: gold }];
      const left = 32, bottom = 28, top = 12, right = 8;
      const stops = [];
      for (let s = 0.75; s <= 8.01; s += 0.25) stops.push(s);
      const maxR = 75 / 0.75;
      const xOf = (s) => left + (s - 0.75) / (8 - 0.75) * (w - left - right);
      const yOf = (r) => top + (1 - r / maxR) * (h - bottom - top);
      ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, h - bottom); ctx.lineTo(w - right, h - bottom); ctx.stroke();
      gains.forEach(({ g, color }) => {
        ctx.strokeStyle = color; ctx.beginPath();
        stops.forEach((s, i) => { const x = xOf(s), y = yOf(g / s); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke();
      });
      const placed = gains.map(({ g, color }) => ({ g, color, y: yOf(g / 6.2) - 4 })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < placed.length; i++) if (placed[i].y < placed[i - 1].y + 13) placed[i].y = placed[i - 1].y + 13;
      const floor = h - bottom - 2;
      if (placed[placed.length - 1].y > floor) {
        const shift = placed[placed.length - 1].y - floor;
        placed.forEach((p) => { p.y -= shift; });
      }
      ctx.font = "11px sans-serif"; ctx.textAlign = "right";
      placed.forEach((p) => { ctx.fillStyle = p.color; ctx.fillText("+" + p.g + " %", w - 8, p.y); });
      ctx.textAlign = "left"; ctx.fillStyle = muted; ctx.fillText("Stop %", w - 52, h - 8);
    });
    paintCanvas($("#qqMilestoneChart"), 200, (ctx, w, h) => {
      const left = 52, bottom = 28, top = 12, right = 36;
      const logs = QQ_MILESTONES.map((p) => Math.log10(p.v));
      const min = Math.min(...logs), max = Math.max(...logs);
      const xOf = (i) => left + i / (QQ_MILESTONES.length - 1) * (w - left - right);
      const yOf = (v) => top + (1 - (Math.log10(v) - min) / (max - min)) * (h - bottom - top);
      ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, h - bottom); ctx.lineTo(w - right, h - bottom); ctx.stroke();
      ctx.strokeStyle = accent; ctx.beginPath();
      QQ_MILESTONES.forEach((p, i) => { const x = xOf(i), y = yOf(p.v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
      ctx.fillStyle = accent;
      QQ_MILESTONES.forEach((p, i) => { ctx.beginPath(); ctx.arc(xOf(i), yOf(p.v), 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = muted; ctx.font = "11px sans-serif";
      QQ_MILESTONES.forEach((p, i) => {
        const last = i === QQ_MILESTONES.length - 1;
        ctx.textAlign = i === 0 ? "left" : last ? "right" : "center";
        ctx.fillText(p.t, last ? w - 4 : i === 0 ? 4 : xOf(i), h - 8);
      });
      ctx.textAlign = "right"; ctx.fillText("log", left - 4, top + 8);
    });
    paintCanvas($("#qqExpectancyChart"), 200, (ctx, w, h) => {
      const rates = [{ p: 0.222, color: muted, be: 3.5 }, { p: 0.27, color: accent, be: 2.7 }, { p: 0.35, color: gold, be: 1.9 }];
      const left = 32, bottom = 28, top = 12, right = 8;
      const minE = 0.222 * 1 - 0.778, maxE = 0.35 * 8 - 0.65;
      const xOf = (r) => left + (r - 1) / 7 * (w - left - right);
      const yOf = (e) => top + (1 - (e - minE) / (maxE - minE)) * (h - bottom - top);
      ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, yOf(0)); ctx.lineTo(w - right, yOf(0)); ctx.stroke();
      rates.forEach(({ p, color, be }) => {
        ctx.strokeStyle = color; ctx.beginPath();
        for (let r = 1; r <= 8.01; r += 0.25) {
          const e = p * r - (1 - p);
          const x = xOf(r), y = yOf(e);
          if (r === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = color; ctx.font = "11px sans-serif";
        ctx.fillText(Math.round(p * 1000) / 10 + "%", xOf(be) + 4, yOf(0) - 6);
      });
      ctx.fillStyle = muted; ctx.fillText("Ø Gewinn R", w - 78, h - 8);
    });
  }
  function paintCanvas(canvas, height, draw) {
    if (!canvas) return;
    const width = canvas.getBoundingClientRect().width;
    if (width < 24) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = "100%";
    canvas.style.height = height + "px";
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    try { draw(ctx, width, height); }
    catch {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#8a8a99";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Chart gerade nicht zeichnenbar.", 12, 28);
    }
  }
  function strokeSeries(ctx, xs, ys, color, width) {
    ctx.beginPath();
    let moved = false;
    ys.forEach((y, i) => {
      if (y == null) { moved = false; return; }
      if (!moved) { ctx.moveTo(xs[i], y); moved = true; }
      else ctx.lineTo(xs[i], y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function axisStamp(day) {
    const text = String(day || "");
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text.slice(8) + "." + text.slice(5, 7) + "." : text;
  }
  function fmtAxis(value) {
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(value);
    if (abs >= 1e12) return (value / 1e12).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Bio";
    if (abs >= 1e9) return (value / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Mrd";
    if (abs >= 1e6) return (value / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Mio";
    if (abs >= 1000) return value.toLocaleString("de-DE", { maximumFractionDigits: 0 });
    if (abs >= 10) return value.toLocaleString("de-DE", { maximumFractionDigits: 1 });
    return value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
  }
  function axisTicks(min, max, count = 4) {
    if (!(max > min)) { min -= 1; max += 1; }
    const raw = (max - min) / Math.max(2, count);
    const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const norm = raw / pow;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * pow;
    const ticks = [];
    for (let value = Math.ceil((min - step * 1e-6) / step) * step; value <= max + step * 1e-6; value += step) ticks.push(+value.toFixed(8));
    if (ticks.length >= 3) return ticks;
    return [min, (min + max) / 2, max].map((value) => +value.toFixed(4));
  }
  function paddedRange(values, includeZero) {
    let min = Math.min(...values), max = Math.max(...values);
    if (includeZero) { min = Math.min(min, 0); max = Math.max(max, 0); }
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.08;
    return { min: min - pad, max: max + pad };
  }
  function gutterFor(ctx, min, max, yFormat) {
    ctx.save();
    ctx.font = "10px sans-serif";
    let width = 24;
    axisTicks(min, max).forEach((tick) => {
      const label = (yFormat || fmtAxis)(tick);
      const measured = typeof ctx.measureText === "function" ? ctx.measureText(label) : null;
      width = Math.max(width, measured && Number.isFinite(measured.width) ? measured.width : label.length * 6);
    });
    ctx.restore();
    return Math.ceil(width + 12);
  }
  function plotBox(w, h, left = 52) {
    const box = { left, right: w - 8, top: 8, bottom: h - 22, w, h };
    box.iw = Math.max(10, box.right - box.left);
    box.ih = Math.max(10, box.bottom - box.top);
    return box;
  }
  function drawAxes(ctx, box, min, max, xTicks, yFormat) {
    const yOf = (value) => box.top + (1 - (value - min) / (max - min || 1)) * box.ih;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "10px sans-serif";
    ctx.strokeStyle = "#2a2a32";
    ctx.fillStyle = "#8a8a99";
    axisTicks(min, max).forEach((tick) => {
      const y = yOf(tick);
      ctx.beginPath(); ctx.moveTo(box.left, y); ctx.lineTo(box.right, y); ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText((yFormat || fmtAxis)(tick), box.left - 4, Math.min(box.bottom, Math.max(box.top + 8, y + 3)));
    });
    (xTicks || []).forEach((tick, i, all) => {
      const x = box.left + tick.t * box.iw;
      ctx.beginPath(); ctx.moveTo(x, box.top); ctx.lineTo(x, box.bottom); ctx.stroke();
      ctx.textAlign = i === 0 ? "left" : i === all.length - 1 ? "right" : "center";
      ctx.fillText(tick.label, x, box.h - 6);
    });
    ctx.strokeStyle = "#3a3a44";
    ctx.beginPath(); ctx.moveTo(box.left, box.top); ctx.lineTo(box.left, box.bottom); ctx.lineTo(box.right, box.bottom); ctx.stroke();
    ctx.restore();
    return yOf;
  }
  function timeTicks(rows, width) {
    const n = rows.length;
    if (n < 2) return [];
    const count = width < 320 ? 3 : 4;
    const seen = new Set();
    const ticks = [];
    for (let i = 0; i < count; i++) {
      const at = Math.round(i * (n - 1) / (count - 1));
      if (seen.has(at)) continue;
      seen.add(at);
      ticks.push({ t: at / (n - 1), label: axisStamp(rows[at].d || rows[at]) });
    }
    return ticks;
  }
  function yMap(groups, top, height) {
    const nums = groups.flat().filter((v) => Number.isFinite(v));
    if (!nums.length) return null;
    let min = Math.min(...nums), max = Math.max(...nums);
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.08;
    min -= pad;
    max += pad;
    return (v) => top + (1 - (v - min) / (max - min)) * height;
  }
  function drawOverviewCharts() {
    const pack = chartPack();
    const closes = pack.c, dates = pack.dates;
    const priceEl = $("#ovQqqPrice");
    const lastClose = lastFinite(closes);
    if (priceEl) priceEl.textContent = lastClose == null ? "QQQ" : "QQQ " + fmtPrice(lastClose);
    const start = dates.length ? rangeStart(dates, qqqRange) : 0;
    const viewDates = dates.slice(start);
    const e10 = emaLine(closes, 10), e20 = emaLine(closes, 20), s50 = smaLine(closes, 50), s200 = smaLine(closes, 200);
    const setLeg = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = Number.isFinite(value) ? value.toFixed(2).replace(".", ",") : "—"; };
    setLeg("ovLegEma10", lastFinite(e10)); setLeg("ovLegEma20", lastFinite(e20)); setLeg("ovLegSma50", lastFinite(s50)); setLeg("ovLegSma200", lastFinite(s200));
    const caption = $("#ovQqqCaption");
    const finiteBars = viewDates.filter((_, i) => Number.isFinite(closes[start + i])).length;
    if (caption) caption.textContent = viewDates.length
      ? (viewDates[0] || "") + " – " + (viewDates.at(-1) || "") + " · " + finiteBars + " Sitzungen"
      : "Noch keine QQQ-Kurse.";
    paintCanvas($("#qqqChart"), 280, (ctx, w, h) => {
      const c = closes.slice(start);
      if (c.filter((v) => Number.isFinite(v)).length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Noch keine QQQ-Kurse.", 12, 28); return; }
      const o = pack.o.slice(start), hi = pack.h.slice(start), lo = pack.l.slice(start), vol = pack.v.slice(start);
      const ve10 = e10.slice(start), ve20 = e20.slice(start), vs50 = s50.slice(start), vs200 = s200.slice(start);
      const priceVals = [...c, ...hi, ...lo, ...ve10, ...ve20, ...vs50, ...vs200].filter((v) => Number.isFinite(v));
      if (priceVals.length < 2) return;
      const range = paddedRange(priceVals);
      const left = gutterFor(ctx, range.min, range.max), right = 10, top = 10, bottom = 22, volH = 34;
      const iw = Math.max(10, w - left - right), priceH = Math.max(20, h - top - bottom - volH - 6);
      const box = { left, right: left + iw, top, bottom: top + priceH, w, h, iw, ih: priceH };
      const map = drawAxes(ctx, box, range.min, range.max, timeTicks(viewDates.map((d) => ({ d })), w));
      const xs = c.map((_, i) => left + (c.length === 1 ? iw / 2 : i / (c.length - 1) * iw));
      const bw = Math.max(1, Math.min(7, iw / Math.max(1, c.length) * 0.62));
      let maxV = 1;
      vol.forEach((v) => { if (Number.isFinite(v) && v > maxV) maxV = v; });
      const volTop = top + priceH + 6;
      c.forEach((close, i) => {
        if (!Number.isFinite(close)) return;
        const open = Number.isFinite(o[i]) ? o[i] : close;
        const high = Number.isFinite(hi[i]) ? hi[i] : Math.max(open, close);
        const low = Number.isFinite(lo[i]) ? lo[i] : Math.min(open, close);
        const up = close >= open;
        ctx.strokeStyle = ctx.fillStyle = up ? "#e8e8ed" : "#6b6b78";
        ctx.beginPath();
        ctx.moveTo(xs[i], map(high)); ctx.lineTo(xs[i], map(low)); ctx.stroke();
        const y1 = map(open), y2 = map(close);
        ctx.fillRect(xs[i] - bw / 2, Math.min(y1, y2), bw, Math.max(1, Math.abs(y2 - y1)));
        const vh = (Number.isFinite(vol[i]) ? vol[i] : 0) / maxV * volH;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(xs[i] - bw / 2, volTop + volH - vh, bw, Math.max(1, vh));
        ctx.globalAlpha = 1;
      });
      const ys = (arr) => arr.map((v) => Number.isFinite(v) ? map(v) : null);
      strokeSeries(ctx, xs, ys(vs200), "#a1a1aa", 1.3);
      strokeSeries(ctx, xs, ys(vs50), "#f87171", 1.3);
      strokeSeries(ctx, xs, ys(ve20), "#fb923c", 1.3);
      strokeSeries(ctx, xs, ys(ve10), "#fbbf24", 1.3);
    });
    const tape = DATA.health && DATA.health.tape;
    const rawDates = tape && Array.isArray(tape.dates) ? tape.dates : (DATA.history || []).filter((h) => Number.isFinite(h.breadth)).map((h) => h.date);
    const rawSeries = tape && Array.isArray(tape.sma50) ? tape.sma50 : (DATA.history || []).map((h) => h.breadth);
    const breadthCount = Math.min(rawSeries.length, rawDates.length || rawSeries.length);
    const breadthSeries = rawSeries.slice(-breadthCount);
    const breadthDates = (rawDates.length ? rawDates : breadthSeries.map(() => "")).slice(-breadthCount);
    paintCanvas($("#breadthChart"), 150, (ctx, w, h) => {
      const nums = breadthSeries.filter((v) => Number.isFinite(v));
      if (nums.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Noch kein Breitenverlauf.", 12, 28); return; }
      const box = plotBox(w, h, gutterFor(ctx, 0, 100, (value) => String(Math.round(value))));
      const map = drawAxes(ctx, box, 0, 100, timeTicks(breadthDates.map((d) => ({ d })), w), (value) => String(Math.round(value)));
      const left = box.left, iw = box.iw;
      const n = breadthSeries.length;
      const xs = breadthSeries.map((_, i) => left + (n === 1 ? iw / 2 : i / (n - 1) * iw));
      const ys = breadthSeries.map((v) => Number.isFinite(v) ? map(Math.max(0, Math.min(100, v))) : null);
      ctx.fillStyle = "rgba(232,232,237,.12)";
      let run = [];
      const flush = () => {
        if (run.length < 2) { run = []; return; }
        ctx.beginPath();
        ctx.moveTo(run[0][0], map(0));
        run.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineTo(run.at(-1)[0], map(0));
        ctx.closePath();
        ctx.fill();
        run = [];
      };
      ys.forEach((y, i) => { if (y == null) flush(); else run.push([xs[i], y]); });
      flush();
      strokeSeries(ctx, xs, ys, "#e8e8ed", 1.4);
    });
    const mco = tape && Array.isArray(tape.mco) ? tape.mco : impulseOf(((DATA.history || []).map((row) => row.breadth)).filter((v) => Number.isFinite(v)));
    const mcoDates = tape && Array.isArray(tape.dates) && tape.dates.length === mco.length ? tape.dates : [];
    paintCanvas($("#impulseChart"), 130, (ctx, w, h) => {
      const nums = mco.filter((v) => Number.isFinite(v));
      if (nums.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Noch kein Universum-McClellan.", 12, 28); return; }
      let max = 1;
      nums.forEach((v) => { const a = Math.abs(v); if (a > max) max = a; });
      const box = plotBox(w, h, gutterFor(ctx, -max, max));
      const yOf = drawAxes(ctx, box, -max, max, timeTicks((mcoDates.length ? mcoDates : mco.map(() => "")).map((d) => ({ d })), w));
      const slot = box.iw / mco.length;
      const bw = Math.max(0.6, Math.min(6, slot * 0.72));
      const zero = yOf(0);
      mco.forEach((v, i) => {
        if (!Number.isFinite(v)) return;
        const y = yOf(v);
        ctx.fillStyle = v >= 0 ? "#6ee7b7" : "#f87171";
        ctx.fillRect(box.left + i * slot, Math.min(y, zero), bw, Math.max(1, Math.abs(zero - y)));
      });
    });
  }
  function renderOverviewBoard() {
    const qqq = weekOf("QQQ"), spy = weekOf("SPY");
    setSigned("ovQqqWeek", qqq, fmtPct(qqq, 1));
    setSigned("ovSpyWeek", spy, fmtPct(spy, 1));
    const dist20 = DATA.health && DATA.health.mas ? DATA.health.mas.distEma20 : null;
    setSigned("ovEma20", dist20, fmtPct(dist20, 1));
    const rsp = DATA.regime ? DATA.regime.rspVsSpy : null;
    setSigned("ovRsp", rsp, Number.isFinite(rsp) ? (rsp > 0 ? "+" : "") + Number(rsp).toFixed(1).replace(".", ",") + " PP" : "—");
    const stocks = (DATA.health && DATA.health.breadth) || DATA.regime && DATA.regime.stockBreadth || [];
    const etfs = (DATA.regime && DATA.regime.etfBreadth) || [];
    const sma50 = breadthPct(stocks, "SMA50"), sma200 = breadthPct(stocks, "SMA200");
    setLevel("ovSma50", sma50);
    setLevel("ovSma200", sma200);
    const label = $("#ovSma50Label");
    if (label) label.textContent = "Über SMA50";
    const b5 = tapeDelta("sma50", 5) ?? seriesDelta("breadth", 5), b20 = tapeDelta("sma50", 20) ?? seriesDelta("breadth", 20);
    const e5 = tapeDelta("etfSma50", 5) ?? seriesDelta("etfBreadth", 5), e20 = tapeDelta("etfSma50", 20) ?? seriesDelta("etfBreadth", 20);
    const pp = (v) => v == null || isNaN(v) ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(1).replace(".", ",") + " PP";
    setSigned("ovBreadth5", b5, pp(b5));
    setSigned("ovBreadth20", b20, pp(b20));
    setLevel("ovEtfSma50", breadthPct(etfs, "SMA50"));
    const etfCountEl = document.getElementById("ovEtfCount");
    if (etfCountEl) {
      const count = DATA.health && DATA.health.tape && Array.isArray(DATA.health.tape.etfCount) ? DATA.health.tape.etfCount.at(-1) : null;
      etfCountEl.textContent = Number.isFinite(count) ? String(count) : "—";
      etfCountEl.className = "";
    }
    setSigned("ovEtf5", e5, pp(e5));
    setSigned("ovEtf20", e20, pp(e20));
    const tape = DATA.health && DATA.health.tape;
    const lastMco = tape && Array.isArray(tape.mco) ? [...tape.mco].reverse().find((v) => Number.isFinite(v)) : null;
    const lastHl = tape && Array.isArray(tape.hl) ? [...tape.hl].reverse().find((v) => Number.isFinite(v)) : null;
    const body = $("#ovBreadthTable tbody");
    if (body) {
      const order = ["EMA10", "EMA20", "EMA21", "SMA50", "SMA200"];
      const rows = [...stocks].sort((a, b) => order.findIndex((key) => String(a.label).includes(key)) - order.findIndex((key) => String(b.label).includes(key))).map((b) => `<tr><td>Über ${esc(String(b.label || "").replace(/[>\s]+/g, " ").trim())}</td><td class="${!Number.isFinite(b.pct) ? "muted" : b.pct >= 60 ? "pos" : b.pct < 40 ? "neg" : ""}">${Number.isFinite(b.pct) ? b.pct.toFixed(1).replace(".", ",") + " %" : "—"}</td></tr>`);
      const signedCell = (value, digits) => `<td class="${pctClass(value)}">${value == null ? "—" : (value > 0 ? "+" : "") + Number(value).toFixed(digits).replace(".", ",")}</td>`;
      const universeCount = META.universe || (DATA.meta && DATA.meta.universe) || (UNIVERSE || []).filter((row) => row.rs != null).length || (DATA.scan || []).length || null;
      const mcoNote = $("#ovMcoNote");
      if (mcoNote) mcoNote.textContent = `Universum-McClellan${universeCount ? " (" + universeCount + " Titel)" : ""}, nicht der NYSE-McClellan.`;
      rows.push(`<tr><td>Universum-McClellan${universeCount ? " (" + universeCount + ")" : ""}</td>${signedCell(lastMco, 1)}</tr>`);
      rows.push(`<tr><td>High/Low · 20 Tage</td>${signedCell(lastHl, 0)}</tr>`);
      body.innerHTML = rows.join("");
    }
    const momentum = new Map((((DATA.momentumMap || {}).points) || []).map((p) => [p.symbol, p]));
    const leaders = $("#ovLeaders tbody");
    if (leaders) {
      const byRs = [...momentum.values()].filter((p) => Number.isFinite(p.rs)).sort((a, b) => b.rs - a.rs || String(a.symbol).localeCompare(b.symbol));
      const month = new Map((((DATA.regime || {}).etfVsSpy) || []).map((row) => [row.symbol, row]));
      const top = (byRs.length ? byRs : ((DATA.regime || {}).etfVsSpy || [])).slice(0, 5);
      const tapeDates = DATA.health && DATA.health.tape && Array.isArray(DATA.health.tape.dates) ? DATA.health.tape.dates : [];
      const asOf = /^\d{4}-\d{2}-\d{2}$/.test(String(tapeDates.at(-1))) ? tapeDates.at(-1) : ((((DATA.history || []).at(-1) || {}).date) || "");
      const scored = byRs.length;
      const themes = momentum.size || ((DATA.regime || {}).etfVsSpy || []).length;
      const status = $("#ovEtfStatus");
      if (status) status.textContent = asOf ? "Stand " + asOf + " · " + scored + "/" + themes + " Themen mit auswertbarem Score" : "";
      leaders.innerHTML = top.length ? top.map((row) => {
        const move = momentum.get(row.symbol) || row;
        const extra = month.get(row.symbol) || row;
        const five = move && Number.isFinite(move.momentum) ? move.momentum : null;
        const rs = move && Number.isFinite(move.rs) ? move.rs : null;
        const own = extra && Number.isFinite(extra.r1m) ? extra.r1m : null;
        const pace = five == null ? "" : `<small class="ov-pace">${(five / 5).toFixed(1).replace(".", ",")} / Handelstag</small>`;
        return `<tr><td>${esc(extra.theme || move.name || "—")}</td><td><strong>${esc(row.symbol)}</strong></td><td class="${pctClass(own)}">${fmtPct(own, 1)}</td><td>${rs == null ? "—" : Number(rs).toFixed(1).replace(".", ",")}</td><td class="${pctClass(five)}">${fmtPlaces(five)} Pl.${pace}</td></tr>`;
      }).join("") : '<tr><td colspan="5" class="muted">Keine Themen-ETFs im Datenstand.</td></tr>';
    }
    const catchup = $("#ovCatchup tbody");
    if (catchup) {
      const rising = (((DATA.momentumMap || {}).points) || []).filter((p) => p.direction === "rising").sort((a, b) => (b.momentum || 0) - (a.momentum || 0)).slice(0, 5);
      catchup.innerHTML = rising.length ? rising.map((p) => `<tr><td>${esc(p.name || "—")}</td><td><strong>${esc(p.symbol)}</strong></td><td class="${pctClass(p.momentum)}">${fmtPlaces(p.momentum)} Pl.</td></tr>`).join("") : '<tr><td colspan="3" class="muted">Kein Thema hat den Platz über fünf Tage gesteigert.</td></tr>';
    }
    const ranges = $("#qqqRanges");
    if (ranges && !ranges.dataset.bound) {
      ranges.dataset.bound = "1";
      ranges.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-qqq-range]");
        if (!btn) return;
        qqqRange = btn.dataset.qqqRange || "1Y";
        $$("#qqqRanges .btn").forEach((b) => b.classList.toggle("active", b === btn));
        drawOverviewCharts();
      });
    }
    requestAnimationFrame(drawOverviewCharts);
  }

  function renderRegime() {
    const r = DATA.regime;
    $("#regimeScore").textContent = r.score;
    $("#regimeState").textContent = r.state;
    const ref = r.dayRef;
    if (ref && ref.date && ref.score != null) {
      const [y, mo, da] = String(ref.date).split("-");
      const shown = da && mo && y ? `${da}.${mo}.${y}` : ref.date;
      const arrow = r.delta >= 0 ? `▲ +${r.delta}` : `▼ ${r.delta}`;
      $("#regimeDelta").textContent = `${arrow} vs. Tagesreferenz ${ref.score} (${shown})`;
    } else {
      $("#regimeDelta").textContent = r.delta >= 0 ? `▲ +${r.delta} vs. Vortag` : `▼ ${r.delta} vs. Vortag`;
    }
    const mix = $("#regimeMixHint");
    if (mix) mix.textContent = "Breadth mischt 55 % Einzeltitel und 45 % ETFs. ETF-Breadth steht extra und zählt nicht noch einmal. Dazu kommen Indextrend, VIX und der Kreditspread aus HYG gegen LQD. Die Stufe wechselt erst nach 3 gleichen Tagen." + (r.qqqBelow200 ? " QQQ liegt unter der SMA200, deshalb bleibt die Stufe höchstens selektiv." : "") + (r.rawState && r.rawState !== r.state ? ` Rohstufe ${r.rawState}, bestätigt ist ${r.state}.` : "");
    $("#regimeComponents").innerHTML = (r.components || []).map((c) => `
      <div class="comp-row">
        <span>${esc(c.name)}</span>
        <div class="comp-bar"><div class="comp-bar-fill" style="width:${Math.max(0, Math.min(100, c.value))}%"></div></div>
        <span class="muted">${c.value}</span>
      </div>`).join("");
    let level = "risk-off";
    for (const m of r.tacticalMap || []) { if (r.score >= m.min) { level = m.level; break; } }
    $$(".tactical-item").forEach((el) => el.classList.toggle("active", el.dataset.level === level));
    // ETF breadth bars
    const eb = r.etfBreadth || [];
    const ebb = $("#etfBreadthBars");
    if (ebb) {
      ebb.innerHTML = eb.length ? eb.map((c) => `
        <div class="comp-row">
          <span>${esc(c.label)} (ETF)</span>
          <div class="comp-bar"><div class="comp-bar-fill" style="width:${Number.isFinite(c.pct) ? Math.max(0, Math.min(100, c.pct)) : 0}%"></div></div>
          <span class="muted">${Number.isFinite(c.pct) ? c.pct + "%" : "—"}</span>
        </div>`).join("") : '<p class="hint">Keine ETF-Breadth-Daten in data.json.</p>';
    }
    const eh = $("#etfBreadthHint");
    if (eh) eh.textContent = r.etfCount != null ? `${r.etfCount} ETFs in der Regime-Config · Breadth gemischt Stock/ETF` : "ETF-Regime-Config";
    const etb = $("#etfRsTable tbody");
    if (etb) {
      const rows = r.etfVsSpy || [];
      etb.innerHTML = rows.length ? rows.map((x) => `<tr>
        <td><strong>${esc(x.symbol)}</strong></td>
        <td>${esc(x.theme || "—")}</td>
        <td class="${pctClass(x.rs1m)}">${fmtPct(x.rs1m)}</td>
        <td class="${pctClass(x.r1m)}">${fmtPct(x.r1m)}</td>
        <td>${x.aboveEma20 ? "✓" : "—"}</td>
        <td>${x.aboveSma50 ? "✓" : "—"}</td>
      </tr>`).join("") : '<tr><td colspan="6" class="muted">Keine ETF-RS-Daten</td></tr>';
    }
    const sht = $("#scoreHistoryTable tbody");
    if (sht) {
      const history = DATA.history || [], hs = history.slice(-30).reverse();
      $("#scoreHistoryHint").textContent = history.length
        ? `Tabelle: ${hs.length} von ${history.length} gespeicherten Datumspunkten (neueste zuerst). Live-Werte wurden am jeweiligen Tag veröffentlicht; nachgerechnete Werte nutzen das heutige Universum.${history.some((point) => point.method !== META.method) ? " Einzelne Punkte stammen aus einer älteren Berechnung." : ""}`
        : "Noch keine gespeicherten Datumspunkte.";
      const scoreText = (v) => Number.isFinite(v) ? v : "—";
      sht.innerHTML = hs.length ? hs.map((h) => `<tr>
        <td>${esc(h.date)}</td>
        <td>${scoreText(h.regime)}</td>
        <td>${esc(h.state || "—")}</td>
        <td${h.healthBreadth ? ` title="SMA50: ${scoreText(h.healthBreadth.sma50)} / ${scoreText(h.healthBreadth.total)} · SMA200: ${scoreText(h.healthBreadth.sma200)} / ${scoreText(h.healthBreadth.total)} Titel"` : ""}>${scoreText(h.health)}</td>
        <td>${scoreText(h.breadth)}</td>
        <td>${scoreText(h.etfBreadth)}</td>
        <td>${esc(h.topTheme || "—")}${Number.isFinite(h.topThemeStr) ? " (" + h.topThemeStr + ")" : ""}</td>
        <td>${h.source === "live" ? "Live" : h.source === "backfill" ? "Nachgerechnet" : "Nicht erfasst"}</td>
      </tr>`).join("") : '<tr><td colspan="8" class="muted">Noch keine Historie</td></tr>';
    }
    drawHist();
  }

  function renderHealth() {
    const h = DATA.health;
    $("#healthScore").textContent = h.score;
    $("#healthState").textContent = h.state;
    $("#healthModifiers").innerHTML = (h.modifiers || []).map((m) => `<span class="mod">${esc(m)}</span>`).join("");
    const ma = h.mas, lastC = (h.series || []).at(-1), distTo = (v) => (lastC && v ? (lastC / v - 1) * 100 : null);
    $("#maGrid").innerHTML = `
      <div class="ma-item"><div class="label">EMA10</div><div class="value">${fmtPrice(ma.ema10)}</div></div>
      <div class="ma-item"><div class="label">EMA20</div><div class="value">${fmtPrice(ma.ema20)}</div></div>
      <div class="ma-item"><div class="label">SMA50</div><div class="value">${fmtPrice(ma.sma50)}</div></div>
      <div class="ma-item"><div class="label">SMA200</div><div class="value">${fmtPrice(ma.sma200)}</div></div>
      <div class="ma-item"><div class="label">Dist EMA10</div><div class="value ${pctClass(ma.distEma10)}">${fmtPct(ma.distEma10,1)}</div></div>
      <div class="ma-item"><div class="label">Dist EMA20</div><div class="value ${pctClass(ma.distEma20)}">${fmtPct(ma.distEma20,1)}</div></div>
      <div class="ma-item"><div class="label">Dist SMA50</div><div class="value ${pctClass(distTo(ma.sma50))}">${fmtPct(distTo(ma.sma50),1)}</div></div>
      <div class="ma-item"><div class="label">Dist SMA200</div><div class="value ${pctClass(distTo(ma.sma200))}">${fmtPct(distTo(ma.sma200),1)}</div></div>
      <div class="ma-item"><div class="label">ATR14</div><div class="value">${fmtPrice(ma.atr14)}</div></div>
      <div class="ma-item"><div class="label">ATR Ext.</div><div class="value">${fixed(ma && ma.atrExtension, 1) ?? "—"}</div></div>`;
    $("#breadthBars").innerHTML = h.breadth.map((b) => {
      const known = Number.isFinite(b.pct);
      return `
      <div class="comp-row">
        <span>${esc(b.label)}</span>
        <div class="comp-bar"><div class="comp-bar-fill" style="width:${known ? b.pct : 0}%"></div></div>
        <span class="muted">${known ? b.pct + "%" : "—"}</span>
      </div>`;
    }).join("");
    drawChart();
  }

  function drawChart() {
    const s = (DATA.health && DATA.health.series) || [];
    const dates = DATA.health && DATA.health.chart && Array.isArray(DATA.health.chart.dates) ? DATA.health.chart.dates.slice(-s.length) : [];
    paintCanvas($("#mcclellanChart"), 180, (ctx, w, h) => {
      const nums = s.filter((v) => Number.isFinite(v));
      if (nums.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Keine Verlaufsdaten (data.json fehlt)", 12, 24); return; }
      const range = paddedRange(nums);
      const box = plotBox(w, h, gutterFor(ctx, range.min, range.max));
      const rows = s.map((v, i) => ({ d: dates[i] || "", v }));
      const yOf = drawAxes(ctx, box, range.min, range.max, timeTicks(rows, w));
      const xs = s.map((_, i) => box.left + (s.length === 1 ? box.iw / 2 : i / (s.length - 1) * box.iw));
      strokeSeries(ctx, xs, s.map((v) => Number.isFinite(v) ? yOf(v) : null), "#6ee7b7", 1.5);
    });
  }

  function drawHist() {
    const hs = DATA.history || [];
    const count = (key) => hs.filter((x) => Number.isFinite(x[key])).length;
    if ($("#regimeHistHint")) $("#regimeHistHint").textContent = hs.length
      ? `Diagramm: ${hs.length} Datumspunkte · Regime ${count("regime")}/${hs.length} (grün) · Index Health ${count("health")}/${hs.length} (gelb). Lücken bedeuten fehlende Werte, nicht 0.`
      : "Noch keine Verlaufsdaten.";
    paintCanvas($("#regimeHist"), 120, (ctx, w, h) => {
      const box = plotBox(w, h, gutterFor(ctx, 0, 100, (value) => String(Math.round(value))));
      const yOf = drawAxes(ctx, box, 0, 100, timeTicks(hs.map((point) => ({ d: point.date })), w), (value) => String(Math.round(value)));
      [["regime", "#6ee7b7"], ["health", "#e5c07b"]].forEach(([key, color]) => {
        ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 1.5; ctx.beginPath();
        const isolated = [];
        hs.forEach((point, i) => {
          if (!Number.isFinite(point[key])) return;
          const x = hs.length === 1 ? box.left + box.iw / 2 : box.left + i / (hs.length - 1) * box.iw;
          const y = yOf(point[key]);
          const follows = Number.isFinite(hs[i - 1]?.[key]);
          if (follows) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          if (!follows && !Number.isFinite(hs[i + 1]?.[key])) isolated.push([x, y]);
        });
        ctx.stroke();
        for (const [x, y] of isolated) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); }
      });
    });
  }
  function panel(id, title, L) {
    const sec = document.getElementById(id); if (!sec) return;
    let el = document.getElementById("an-" + id);
    if (!el) { el = document.createElement("div"); el.id = "an-" + id; el.className = "card"; el.style.marginTop = "14px"; sec.appendChild(el); }
    el.innerHTML = `<h3>${title}${DEMO ? ' <span class="badge offline" style="margin-left:6px">Demo-Daten</span>' : ""}</h3><ul class="change-list" style="margin:0">${L.map((x) => `<li><span class="tag">•</span><span>${x}</span></li>`).join("")}</ul><p class="hint" style="margin-top:8px">Regelbasierte Auswertung, keine Empfehlung.</p>`;
  }
  function renderOverviewAnalysis() {
    const q = typeof liveQuotes === "object" && liveQuotes ? liveQuotes : {}, g = [...(q.us || []), ...(q.global || [])].filter((r) => r.d1 != null);
    if (!g.length) return;
    const up = g.filter((r) => r.d1 > 0).length, vix = (q.cmdty || []).find((r) => r.symbol === "^VIX");
    const L = [`<b>Tagesbild:</b> ${up} von ${g.length} Indizes/Futures im Plus; Median ${fmtPct(med(g.map((r) => r.d1)), 2)}.`];
    if (vix && vix.price != null) L.push(`<b>VIX ${fmtPrice(vix.price)}:</b> ` + (vix.price < 15 ? "ruhig (Selbstzufriedenheit beachten)." : vix.price < 20 ? "normal." : vix.price < 30 ? "erhöht – kleinere Größe erwägen." : "Stress – Gap-Risiko hoch."));
    panel("overview", "Analyse Überblick", L);
  }
  function renderAnalyses() {
    const R = DATA.regime, Hh = DATA.health, N = DATA.narratives, O = DATA.opportunities, S = DATA.screener, hist = DATA.history || [];
    const cs = [...R.components].sort((a, b) => b.value - a.value), lo = cs[cs.length - 1], hi = cs[0];
    const L1 = [`<b>Stand:</b> Score ${R.score} (${esc(R.state)}), ${R.delta >= 0 ? "+" : ""}${R.delta} gegenüber der Tagesreferenz.`, `<b>Treiber:</b> stärkste Komponente ${esc(hi.name)} (${hi.value}), schwächste ${esc(lo.name)} (${lo.value}).` + (lo.value < 40 ? " Die Schwäche bremst – Risiko erst bei Besserung erhöhen." : "")];
    if (Hh.score >= 70 && R.score < 45) L1.push("<b>Divergenz:</b> Index stark, Breite/Narratives schwach – enge Führung, Rücksetzer-Risiko höher.");
    if (Hh.score < 45 && R.score >= 65) L1.push("<b>Divergenz:</b> Breite gut, Index schwach – möglicher Übergang; auf Bestätigung durch QQQ achten.");
    if (hist.length >= 5) { const { date, regime: a } = hist.at(-5); L1.push(`<b>Verlauf:</b> Score am ${esc(date)}: ${a} → heute ${R.score} (${R.score - a >= 0 ? "+" : ""}${R.score - a}).`); }
    L1.push("<b>Handhabung:</b> Das Regime steuert das Gesamtrisiko (z. B. kleinere Größe in schwächeren Phasen), nicht einzelne Einstiege.");
    panel("regime", "Analyse Regime", L1);
    const m = Hh.mas, last = (Hh.series || []).at(-1), dd = (v) => (last && v ? (last / v - 1) * 100 : null), stack = [m.ema10 > m.ema20, m.ema20 > m.sma50, m.sma50 > m.sma200].filter(Boolean).length, b = Object.fromEntries(Hh.breadth.map((x) => [x.label, x.pct]));
    const L2 = [`<b>Trend-Stack:</b> ${stack}/3 Ordnungen erfüllt (EMA10 > EMA20 > SMA50 > SMA200)` + (stack === 3 ? " – sauberer Aufwärtstrend." : stack === 0 ? " – Abwärtsstruktur." : " – gemischt."), `<b>Abstände:</b> zu SMA50 ${fmtPct(dd(m.sma50), 1)}, zu SMA200 ${fmtPct(dd(m.sma200), 1)}, zu EMA20 ${fmtPct(m.distEma20, 1)}.`,
      `<b>Dehnung:</b> ATR-Extension ${m.atrExtension ?? "—"}` + (m.atrExtension >= 6 ? " – überdehnt, Rücksetzer wahrscheinlicher; Neueinstiege vorsichtig." : m.atrExtension <= 0 ? " – unter dem 50er; Erholung abwarten." : " – im normalen Bereich.")];
    if (last && m.sma50 && last > m.sma50 && b["> SMA50"] < 50) L2.push(`<b>Breite:</b> QQQ über SMA50, aber nur ${b["> SMA50"]} % der Titel – schmale Führung.`); else if (b["> SMA50"] != null) L2.push(`<b>Breite:</b> ${b["> SMA50"]} % über SMA50, ${b["> SMA200"] ?? "—"} % über SMA200.`);
    if ((Hh.modifiers || []).length) L2.push(`<b>Modifier:</b> ${Hh.modifiers.map(esc).join(", ")}.`);
    panel("health", "Analyse Index Health", L2);
    const ns = [...N].sort((a, b2) => b2.strength - a.strength), act = N.filter((n) => n.status === "Active").length;
    const L3 = [`<b>Führend:</b> ${ns.slice(0, 3).map((n) => `${esc(n.name)} (${n.strength})`).join(", ")}. <b>Schwächstes:</b> ${esc(ns[ns.length - 1].name)} (${ns[ns.length - 1].strength}).`, `<b>Erholung (Strength niedrig, Thrust positiv):</b> ${lst(N.filter((n) => n.strength < 50 && n.thrust > 0).map((n) => n.name))}.`, `<b>Ermüdung (Strength hoch, Thrust negativ):</b> ${lst(N.filter((n) => n.strength >= 60 && n.thrust < 0).map((n) => n.name))}.`, `<b>Konzentration:</b> ${act} von ${N.length} Themen aktiv – ` + (act <= 1 ? "Führung sehr eng." : "Führung breiter verteilt.")];
    const thin = N.filter((n) => n.members < 3).map((n) => n.name); if (thin.length) L3.push(`<b>Vorsicht:</b> sehr kleine Gruppen (${lst(thin)}) – Aussagekraft begrenzt.`);
    panel("narratives", "Analyse Narratives", L3);
    const q = (k) => O.filter((r) => r.quality === k).length, tg = (t) => O.filter((r) => (r.structure || []).some((x) => new RegExp(t, "i").test(x))).map((r) => r.ticker), c = {};
    O.filter((r) => r.quality === "Leader").forEach((r) => (c[r.narrative] = (c[r.narrative] || 0) + 1));
    panel("opportunities", "Analyse Opportunities", [`<b>Qualität:</b> ${q("Leader")} Leader, ${q("Neutral")} Neutral, ${q("Laggard")} Laggards von ${O.length}.`, `<b>Fresh:</b> ${lst(tg("fresh"))}. <b>Resets/Pullbacks:</b> ${lst(tg("reset|pullback"))}. <b>Extended:</b> ${lst(tg("extended"))}.`, `<b>Leader-Themen:</b> ${Object.entries(c).sort((a, b2) => b2[1] - a[1]).slice(0, 3).map(([k, v]) => esc(k) + " ×" + v).join(", ") || "—"}.`]);
    panel("screener", "Analyse Screener", [`<b>Treffer:</b> ${S.length}; Median ATR-Ext. ${fmtPrice(med(S.map((r) => r.atrExt)), 1)}.`, `<b>Einstiegsnah (ATR-Ext. ≤ 5):</b> ${lst(S.filter((r) => r.atrExt <= 5).map((r) => r.ticker))}.`, `<b>Nah an EMA20 (±3 %):</b> ${lst(S.filter((r) => Math.abs(r.distEma20) <= 3).map((r) => r.ticker))}.`, `<b>Gedehnt (ATR-Ext. > 8):</b> ${lst(S.filter((r) => r.atrExt > 8).map((r) => r.ticker))}.`]);
  }
  let narrMode = "strength";
  function renderNarratives() {
    let rows = [...DATA.narratives];
    rows.sort((a, b) => narrMode === "strength" ? b.strength - a.strength : b.thrust - a.thrust);
    $("#narrativesTable tbody").innerHTML = rows.map((n, i) => `
      <tr>
        <td class="muted">${i+1}</td><td><strong>${esc(n.name)}</strong></td>
        <td>${n.strength}</td><td class="${pctClass(n.thrust)}">${fmtPct(n.thrust,1)}</td>
        <td>${esc(n.status)}</td><td class="muted">${n.members}</td><td class="muted">${(n.leaders || []).map(esc).join(", ") || "—"}</td>
      </tr>`).join("");
  }

  let oppFilter = "all";
  function renderOpportunities() {
    let rows = [...DATA.opportunities];
    if (oppFilter === "fresh") rows = rows.filter((r) => r.structure.includes("Fresh"));
    else if (oppFilter === "leaders") rows = rows.filter((r) => r.quality === "Leader");
    else if (oppFilter === "resets") rows = rows.filter((r) => r.structure.some((s) => /reset/i.test(s)));
    else if (oppFilter === "extended") rows = rows.filter((r) => r.structure.includes("Extended"));
    else if (oppFilter === "laggards") rows = rows.filter((r) => r.quality === "Laggard");
    rows.sort((a, b) => b.rs - a.rs);
    $("#opportunitiesTable tbody").innerHTML = rows.map((r) => `
      <tr>
        <td>${tickerLink(r.ticker)}</td><td class="muted">${esc(r.name)}</td>
        <td>${r.rs}</td><td class="${pctClass(r.thrust)}">${fmtPct(r.thrust,1)}</td>
        <td><span class="badge-quality ${String(r.quality).toLowerCase().replace(/[^a-z-]/g, "")}">${esc(r.quality)}</span></td>
        <td><div class="structure-tags">${(r.structure||[]).map((s)=>`<span class="structure-tag">${esc(s)}</span>`).join("")||"—"}</div></td>
        <td class="muted">${esc(r.narrative)}</td>
      </tr>`).join("");
  }

  let scrTab = "strength";
  let mapFilter = "all";
  let mapTrails = true;
  let mapSelected = null;
  const CORR_STEPS = {
    1: `<div class="scr-step-body">
      <p><b>Schritt 1 – Markantes Tief finden.</b> Im Index (z. B. Nasdaq 100) ein klares Korrektur-Tief markieren – im Video-Beispiel der 20.11. mit rund −20 % vom Hoch.</p>
      <p class="hint" style="margin:0">Praxis: Hoch/Tief im Chart setzen, Anzahl Handelstage seit dem Tief notieren (oft ~10–20 Tage). Dieses Fenster ist der Lookback für Schritt 2.</p>
    </div>`,
    2: `<div class="scr-step-body">
      <p><b>Schritt 2 – Screener auf die Phase seit dem Tief.</b> Filtern nach Kursplus seit dem Tief (Video: &gt;10–15 %), ausreichend Tagesrange (ADR &gt; 4 %) und solider Marktkapitalisierung (Video: &gt;50 Mrd. $, keine reinen Zockerpapiere).</p>
      <p class="hint" style="margin:0">Perf, RS und ATR-Extension bleiben die Video-Schwellen. ADR über 20 Tage und der Umsatz über 5 Tage stehen als gemessene Spalten daneben.</p>
    </div>`,
    3: `<div class="scr-step-body">
      <p><b>Schritt 3 – Thema / Narrativ erkennen.</b> Häufen sich Gewinner in einem Sektor (im Video z. B. Cybersecurity: FTNT, PANW + Ableger wie NTSK, S, ZS), ist das oft das Leit-Thema der Erholung.</p>
      <p class="hint" style="margin:0">Rechts siehst du automatische Cluster aus den Treffern. Ein Thema mit mehreren Namen schlägt Einzelaktien ohne Peer-Bestätigung.</p>
    </div>`,
    4: `<div class="scr-step-body">
      <p><b>Schritt 4 – Charts auf Setups prüfen.</b> Einzelcharts der Themen-Leader öffnen und nur einsteigen, wenn dein System (Breakout, EMA-Hold, Flagge o. Ä.) greift – nicht weil die Liste grün ist.</p>
      <p class="hint" style="margin:0">Momentum-Effekt: Gewinner der letzten Wochen/Monate liefen historisch im Schnitt besser weiter als Verlierer (Jegadeesh &amp; Titman). Trotzdem bleibt es Risikomanagement + Setup-Disziplin.</p>
    </div>`
  };

  function universeRows() {
    const by = new Map();
    const absorb = (r, src) => {
      const t = (r.ticker || r.symbol || "").toUpperCase();
      if (!t) return;
      const row = by.get(t) || { ticker: t, close: null, rs: null, atrExt: null, dist: null, theme: "", source: "", perf1m: null, perf3m: null, perf6m: null, adr: null, vol1w: null, avgVol: null, dv: null, distEma21: null, distEma50: null, stack: false };
      if (r.close != null) row.close = r.close;
      else if (r.price != null && row.close == null) row.close = r.price;
      if (r.rs1m != null) row.rs = r.rs1m;
      else if (r.rs != null && row.rs == null) row.rs = r.rs;
      if (r.atrExt != null) row.atrExt = r.atrExt;
      const dist = r.distEma20 ?? r.distEma21;
      if (dist != null && row.dist == null) row.dist = dist;
      if ((r.narrative || r.theme) && !row.theme) row.theme = r.narrative || r.theme;
      if (r.perf1m != null) row.perf1m = r.perf1m;
      if (r.perf3m != null) row.perf3m = r.perf3m;
      if (r.perf6m != null) row.perf6m = r.perf6m;
      if (r.adr != null) row.adr = r.adr;
      if (r.vol1w != null) row.vol1w = r.vol1w;
      if (r.avgVol != null) row.avgVol = r.avgVol;
      if (r.dv != null) row.dv = r.dv;
      if (r.distEma21 != null) row.distEma21 = r.distEma21;
      if (r.distEma50 != null) row.distEma50 = r.distEma50;
      if (r.stack) row.stack = true;
      ["perfFromLow", "ema9", "distEma9", "tightBase", "volumeDry", "baseRange", "dryVol", "avwap", "distAvwap", "marketCap", "trailingPE", "forwardPE", "profitMargin", "revenueGrowth", "earningsGrowth", "debtToEquity", "grossMargin", "market", "name", "lowDate", "avwapAnchor", "distHigh", "aboveSma50"].forEach((key) => {
        if (r[key] != null && row[key] == null) row[key] = r[key];
      });
      if (r.tightBase) row.tightBase = true;
      if (r.volumeDry) row.volumeDry = true;
      row.source = row.source ? row.source + ", " + src : src;
      by.set(t, row);
    };
    (UNIVERSE || []).forEach((r) => { if (r.rs != null || r.adr != null || r.perf1m != null) absorb(r, "Universum"); });
    // Ältere data.json hat die Setup-Felder noch unter scan. Neue Stände nicht.
    (DATA.scan || []).forEach((r) => absorb(r, "Universum"));
    (DATA.screener || []).forEach((r) => absorb(r, "Screener"));
    (DATA.opportunities || []).forEach((r) => absorb(r, "Opp"));
    const M = MARTIN || {};
    ["leader", "potent", "mega", "etfs", "premarket"].forEach((k) => {
      (M[k] || []).forEach((r) => absorb(r, "Martin/" + k));
    });
    return [...by.values()];
  }

  /** RS-Rang ist Pflicht. 1M-Performance nur, wenn der Titel sie hat. */
  function optionalMin(id) {
    const el = document.getElementById(id);
    if (!el || String(el.value).trim() === "") return null;
    const n = Number(el.value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function screenExtras(prefix) {
    return {
      adrMin: optionalMin(prefix + "Adr20"),
      dvMin: optionalMin(prefix + "Dv"),
      volMin: optionalMin(prefix + "Vol1w"),
      avgVolMin: optionalMin(prefix + "AvgVol"),
      stack: !!document.getElementById(prefix + "Stack")?.checked
    };
  }
  function clearExtras(prefix) {
    ["Adr20", "Dv", "Vol1w", "AvgVol"].forEach((id) => {
      const el = document.getElementById(prefix + id);
      if (el) el.value = "";
    });
    const stack = document.getElementById(prefix + "Stack");
    if (stack) stack.checked = false;
  }
  function passScreen(r, perfMin, rsMin, atrMin, extra = {}) {
    if (r.rs == null || r.rs < rsMin) return false;
    if (perfMin > 0 && r.perf1m != null && r.perf1m < perfMin) return false;
    if (atrMin > 0 && r.atrExt != null && r.atrExt < atrMin) return false;
    if (extra.adrMin != null && !(r.adr >= extra.adrMin)) return false;
    if (extra.dvMin != null && !(r.dv >= extra.dvMin)) return false;
    if (extra.volMin != null && !(r.vol1w >= extra.volMin)) return false;
    if (extra.avgVolMin != null && !(r.avgVol >= extra.avgVolMin)) return false;
    if (extra.stack && !r.stack) return false;
    return true;
  }
  function setupMarks(r) {
    const luke = r.avgVol >= 500000 && r.dv >= 300;
    const potent = r.distEma21 != null && r.distEma21 >= 0 && r.distEma50 != null && r.distEma50 > 0 && r.vol1w > 3.5;
    const qulla = r.adr >= 4 && r.dv >= 3 && r.stack && r.rs >= 80;
    const move = r.perf1m >= 30 || r.perf3m >= 30;
    return [luke ? "Leader" : "", potent ? "Potent" : "", qulla ? "Qulla" : "", move ? "Move" : ""].filter(Boolean).join(" · ") || "—";
  }
  function scanOf(ticker) {
    const fromUniverse = (UNIVERSE || []).find((row) => row.ticker === ticker && (row.adr != null || row.perf6m != null));
    if (fromUniverse) return fromUniverse;
    return (DATA.scan || []).find((row) => row.ticker === ticker) || {};
  }
  function strengthCell(r) {
    const bits = [];
    if (r.perf1m != null) bits.push(fmtPct(r.perf1m, 1));
    if (r.rs != null) bits.push("RS " + fmtPrice(r.rs, 0));
    return bits.join(" · ") || "—";
  }

  function epStat(label, value) {
    return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value" style="font-size:22px">${value}</div></div>`;
  }
  function epLine(stats, label) {
    const pending = stats && stats.open ? `, ${stats.open} noch offen und nicht in der Quote` : "";
    if (!stats || !stats.n) return `${label}: keine abgeschlossenen Trades${pending}.`;
    const rate = stats.winRate == null ? "—" : String(stats.winRate).replace(".", ",") + " %";
    const per = stats.per10 == null ? "—" : (stats.per10 > 0 ? "+" : "") + String(stats.per10).replace(".", ",") + "R";
    const avg = stats.avgR == null ? "—" : (stats.avgR > 0 ? "+" : "") + String(stats.avgR).replace(".", ",") + "R";
    const mfe = stats.avgMfe == null ? "" : `, bester Kurs im Schnitt ${(stats.avgMfe > 0 ? "+" : "") + String(stats.avgMfe).replace(".", ",")}R`;
    const thin = stats.n < 8 ? " Zu wenige abgeschlossene Trades für eine belastbare Quote." : "";
    return `${label}: ${stats.n} Trades, ${stats.wins} Gewinner, ${stats.losses} Verlierer, Trefferquote ${rate}, realisiert im Schnitt ${avg}${mfe}, auf 10 Trades ${per}${pending}.${thin}`;
  }
  function renderEpisodic() {
    const report = DATA.episodic;
    const recent = report && Array.isArray(report.recent) ? report.recent : [];
    const tb = $("#epTable tbody");
    if (tb) {
      tb.innerHTML = recent.map((row) => {
        const notes = [row.fresh ? "frisch" : "", row.earnings ? "Zahlen ±3 Tage" : "", row.liquid ? "Volumen ≥ 2×" : "Volumen dünn", row.wide ? "Stop > 1,5× ADR" : "Stop im ADR-Band", row.base ? "63 Tage nicht unter −25 %" : "63 Tage unter −25 %"].filter(Boolean).join(" · ");
        return `<tr>
          <td><strong>${esc(row.ticker)}</strong></td>
          <td>${esc(row.date || "")}</td>
          <td class="pos">${fmtPct(row.gap, 1)}</td>
          <td>${row.volX == null ? "—" : fmtPrice(row.volX, 1) + "×"}</td>
          <td>${row.adr == null ? "—" : fmtPct(row.adr, 1)}</td>
          <td>${fmtPrice(row.buy)}</td>
          <td>${fmtPrice(row.sell)}</td>
          <td class="${pctClass(row.prior63)}">${fmtPct(row.prior63, 0)}</td>
          <td class="muted">${esc(notes)}</td>
        </tr>`;
      }).join("") || `<tr><td colspan="9" class="muted">Im Datenstand keine Kurslücke von mindestens 10 % in den letzten 40 Sitzungen.</td></tr>`;
    }
    const count = $("#epCount");
    if (count) count.textContent = report ? `${recent.length} Gaps im Fenster · Halt im Backtest ${report.hold || 10} Sitzungen nach dem Fill` : "Noch kein Episodic-Block im Datenstand.";
    const video = report && report.backtest && report.backtest.video;
    const qulla = report && report.backtest && report.backtest.qulla;
    const tiles = $("#epStats");
    if (tiles) {
      tiles.innerHTML = video && video.n ? [
        epStat("Trades", String(video.n)),
        epStat("Trefferquote", (video.winRate == null ? "—" : String(video.winRate).replace(".", ",")) + " %"),
        epStat("Schnitt", (video.avgR > 0 ? "+" : "") + String(video.avgR).replace(".", ",") + "R"),
        epStat("auf 10 Trades", (video.per10 > 0 ? "+" : "") + String(video.per10).replace(".", ",") + "R")
      ].join("") : "";
    }
    const markets = report && Array.isArray(report.marketDays) && report.marketDays.length
      ? " Markt-Tage, nicht als Einzel-Setup in der Liste: " + report.marketDays.map((day) => `${day.date} (${day.names} Treffer ab 10 %, Median ${String(day.median).replace(".", ",")} %)`).join("; ") + "."
      : "";
    const longer = report && report.backtest && Array.isArray(report.backtest.longer)
      ? " " + report.backtest.longer.map((bucket) => epLine(bucket.qulla, `Dieselben Zusätze, geschlossen nach ${bucket.sessions} Sitzungen`)).join(" ")
      : "";
    const text = report
      ? epLine(video, "Nur Gap ≥ 10 %, geschlossen nach 10 Sitzungen") + " " + epLine(qulla, "Zusätzlich Volumen ≥ 2×, Stop ≤ 1,5× ADR, 63 Tage nicht unter −25 % und kein Markt-Tag, ebenfalls 10 Sitzungen") + longer + markets + ` Kosten ${String(report.backtest.costR ?? 0.1).replace(".", ",")}R je Trade. Die Kursreihen reichen über ${report.backtest.sessions || "—"} Sitzungen. Delistete Titel fehlen, der Test bleibt auf die heutigen Indexmitglieder beschränkt.` + " Das Video-Schema 7× −1R + 10R = +3R ist eine Illustration, kein Sollwert. Ein Gap durch den Sell-Stop wird zum Eröffnungskurs gebucht und kann schlechter als −1R sein. Trades ohne volle Haltedauer bleiben offen und zählen nicht mit. Mehrere Trades desselben Titels sind nicht unabhängig."
      : "Der Backtest steht hier, sobald der Datenlauf die Tagesreihen ausgewertet hat.";
    const box = $("#epBacktest");
    if (box) box.textContent = text;
    const side = $("#qqEpStats");
    if (side) side.innerHTML = report ? `<p class="hint" style="margin:0">${esc(text)}</p>` : "";
  }

  function tickerLink(ticker) {
    return `<a href="#tickerDetail" data-detail="${esc(ticker)}"><strong>${esc(ticker)}</strong></a>`;
  }
  function passCorrection(r, perfMin, rsMin, atrMin, extra = {}) {
    if (r.rs == null || r.rs < rsMin) return false;
    const move = r.perfFromLow ?? r.perf1m;
    if (perfMin > 0 && move != null && move < perfMin) return false;
    if (atrMin > 0 && r.atrExt != null && r.atrExt < atrMin) return false;
    if (extra.adrMin != null && !(r.adr >= extra.adrMin)) return false;
    if (extra.dvMin != null && !(r.dv >= extra.dvMin)) return false;
    if (extra.volMin != null && !(r.vol1w >= extra.volMin)) return false;
    if (extra.avgVolMin != null && !(r.avgVol >= extra.avgVolMin)) return false;
    if (extra.stack && !r.stack) return false;
    return true;
  }
  function showTicker(ticker) {
    const row = universeRows().find((item) => item.ticker === ticker) || scanOf(ticker);
    const box = $("#tickerDetail"), title = $("#tickerDetailTitle"), body = $("#tickerDetailBody");
    if (!box || !body) return;
    box.hidden = false;
    if (title) title.textContent = ticker + (row && row.name ? " · " + row.name : "");
    const cap = row && row.marketCap != null ? (row.marketCap / 1e9).toFixed(1).replace(".", ",") + " Mrd." : "—";
    const yn = (value) => value ? "ja" : "nein";
    body.innerHTML = `<div class="table-wrap"><table class="data-table"><tbody>
      <tr><td>Kurs</td><td>${fmtPrice(row && row.close)}</td><td>RS</td><td>${row && row.rs != null ? row.rs : "—"}</td></tr>
      <tr><td>1M / 3M / 6M</td><td>${fmtPct(row && row.perf1m, 1)} / ${fmtPct(row && row.perf3m, 1)} / ${fmtPct(row && row.perf6m, 1)}</td><td>Seit Tief</td><td>${fmtPct(row && row.perfFromLow, 1)}${row && row.lowDate ? " · " + esc(row.lowDate) : ""}</td></tr>
      <tr><td>EMA9</td><td>${fmtPrice(row && row.ema9, 2)} · ${fmtPct(row && row.distEma9, 1)}</td><td>Anchored VWAP</td><td>${fmtPrice(row && row.avwap, 2)} · ${fmtPct(row && row.distAvwap, 1)}${row && row.avwapAnchor ? " ab " + esc(row.avwapAnchor) : ""}</td></tr>
      <tr><td>Enge Base</td><td>${yn(row && row.tightBase)} · Spanne ${row && row.baseRange != null ? fmtPct(row.baseRange, 1) : "—"}</td><td>Volumen trocken</td><td>${yn(row && row.volumeDry)} · ${row && row.dryVol != null ? fmtPrice(row.dryVol, 2) : "—"}</td></tr>
      <tr><td>Marktkapitalisierung</td><td>${cap}</td><td>KGV / Forward</td><td>${row && row.trailingPE != null ? fmtPrice(row.trailingPE, 1) : "—"} / ${row && row.forwardPE != null ? fmtPrice(row.forwardPE, 1) : "—"}</td></tr>
      <tr><td>Umsatzwachstum</td><td>${fmtPct(row && row.revenueGrowth, 1)}</td><td>Gewinnwachstum</td><td>${fmtPct(row && row.earningsGrowth, 1)}</td></tr>
      <tr><td>Nettomarge / Bruttomarge</td><td>${fmtPct(row && row.profitMargin, 1)} / ${fmtPct(row && row.grossMargin, 1)}</td><td>Verschuldung</td><td>${row && row.debtToEquity != null ? fmtPrice(row.debtToEquity, 1) : "—"}</td></tr>
    </tbody></table></div><p class="hint">Setup-Werte aus den Tagesschlusskursen. Fundamentaldaten von Yahoo, ohne Gewähr. Keine Anlageberatung.</p>`;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function fmtMacro(value, unit) {
    if (value == null || !Number.isFinite(+value)) return "—";
    const n = +value;
    if (unit === "Landeswährung") return n.toLocaleString("de-DE", { notation: "compact", maximumFractionDigits: 1 });
    const digits = Math.abs(n) >= 100 ? 1 : 2;
    return n.toLocaleString("de-DE", { maximumFractionDigits: digits, minimumFractionDigits: unit === "%" || unit === "Pp." ? 2 : 0 }) + (unit ? " " + unit : "");
  }
  function drawSeries(id, rows, yFormat) {
    paintCanvas($("#" + id), 180, (ctx, w, h) => {
      const pts = (rows || []).filter((row) => row && Number.isFinite(row.v));
      if (pts.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Keine Reihe", 12, 28); return; }
      const range = paddedRange(pts.map((row) => row.v));
      const box = plotBox(w, h, gutterFor(ctx, range.min, range.max, yFormat));
      const yOf = drawAxes(ctx, box, range.min, range.max, timeTicks(pts, w), yFormat);
      const xs = pts.map((_, i) => box.left + i / (pts.length - 1) * box.iw);
      strokeSeries(ctx, xs, pts.map((row) => yOf(row.v)), "#6ee7b7", 1.5);
    });
  }
  function renderMacro() {
    const box = $("#macroTiles");
    if (!box) return;
    const macro = DATA && DATA.macro;
    if (!macro || !Array.isArray(macro.tiles) || !macro.tiles.length) {
      box.innerHTML = `<div class="tile"><div class="tile-label">Marktlage</div><div class="tile-value">—</div><div class="tile-state">Kein Stand</div></div>`;
      return;
    }
    if ($("#macroSummary")) $("#macroSummary").textContent = macro.summary || "";
    box.innerHTML = macro.tiles.map((tile) => {
      const change = tile.change == null ? "—" : ((tile.change > 0 ? "+" : "") + String(tile.change).replace(".", ",") + (tile.changeLabel ? " · " + tile.changeLabel : ""));
      return `<div class="tile"><div class="tile-label">${esc(tile.label)}</div><div class="tile-value">${esc(fmtMacro(tile.value, tile.unit))}</div><div class="tile-state">${esc(change)}</div><div class="tile-state">${esc(tile.hint || "")}</div></div>`;
    }).join("");
    if ($("#macroNotes")) $("#macroNotes").innerHTML = (macro.notes || []).map((note) => `<li><span>${esc(note)}</span></li>`).join("") || `<li class="muted">Keine Einordnung.</li>`;
    if ($("#macroMissing")) $("#macroMissing").textContent = macro.missing && macro.missing.length ? "Nicht geladen: " + macro.missing.join(", ") + "." : "";
    const series = macro.series || {};
    drawSeries("macroM2", series.m2);
    drawSeries("macroTnx", series.tnx);
    drawSeries("macroCurve", series.curve);
    drawSeries("macroDxy", series.dxy);
  }
  function fmtCap(value) {
    if (value == null || !Number.isFinite(+value)) return "—";
    const n = +value;
    if (Math.abs(n) >= 1e12) return (n / 1e12).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " Bio. $";
    if (Math.abs(n) >= 1e9) return (n / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Mrd. $";
    return n.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " $";
  }
  function paintBars(id, rows) {
    paintCanvas($("#" + id), 180, (ctx, w, h) => {
      const pts = (rows || []).filter((row) => row && Number.isFinite(row.v));
      if (!pts.length) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Keine Reihe", 12, 28); return; }
      const range = paddedRange(pts.map((row) => row.v), true);
      const box = plotBox(w, h, gutterFor(ctx, range.min, range.max));
      const yOf = drawAxes(ctx, box, range.min, range.max, timeTicks(pts, w));
      const slot = box.iw / pts.length;
      const zero = yOf(0);
      pts.forEach((row, i) => {
        const y = yOf(row.v);
        ctx.fillStyle = row.v >= 0 ? "#6ee7b7" : "#f87171";
        ctx.fillRect(box.left + i * slot + 1, Math.min(y, zero), Math.max(2, slot - 2), Math.max(1, Math.abs(zero - y)));
      });
    });
  }
  function renderCryptoBrief(desk) {
    const brief = desk && desk.brief;
    const summary = $("#cryptoBriefSummary");
    if (!summary) return;
    if (!brief) {
      summary.textContent = "Die Tageslage fehlt in diesem Datenstand.";
      return;
    }
    summary.textContent = brief.summary || "";
    const flowTile = (label, pack) => {
      const week = pack && pack.week;
      const last = pack && pack.last;
      return [label, week == null ? "—" : ((week > 0 ? "+" : "") + week.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "\u00a0Mio.\u00a0$"), last ? "letzter Tag " + last.d + " · " + ((last.v > 0 ? "+" : "") + last.v.toLocaleString("de-DE", { maximumFractionDigits: 1 })) + " Mio. $" : "keine Sitzung"];
    };
    const liq = (brief.liquidations || []).find((row) => row.symbol === "BTC") || {};
    const oi = (brief.openInterest || []).find((row) => row.symbol === "BTC") || {};
    $("#cryptoBriefTiles").innerHTML = [
      flowTile("Bitcoin-ETF 5 Sitzungen", brief.flows && brief.flows.btc),
      flowTile("Ether-ETF 5 Sitzungen", brief.flows && brief.flows.eth),
      flowTile("Solana-ETF 5 Sitzungen", brief.flows && brief.flows.sol),
      ["BTC-Liquidationen", liq.longUsd == null ? "—" : fmtCap(liq.longUsd) + " Long", liq.shortUsd == null ? "OKX" : fmtCap(liq.shortUsd) + " Short · " + (liq.hours || "—") + " h"],
      ["BTC Open Interest", oi.usd == null ? "—" : fmtCap(oi.usd), oi.change7 == null ? "OKX-Swap" : "7 Tage " + fmtPct(oi.change7, 1)],
      ["Breite 7 Tage", String((brief.breadth || []).filter((row) => row.perf7 > 0).length) + " / " + String((brief.breadth || []).length), (brief.breadth || []).map((row) => row.symbol).join(", ")],
    ].map(([label, value, state]) => `<div class="tile"><div class="tile-label">${esc(label)}</div><div class="tile-value">${esc(value)}</div><div class="tile-state">${esc(state)}</div></div>`).join("");
    paintBars("cryptoEtfChart", brief.flows && brief.flows.btc && brief.flows.btc.series);
    paintBars("cryptoEthEtfChart", brief.flows && brief.flows.eth && brief.flows.eth.series);
    paintCanvas($("#cryptoBreadthChart"), 180, (ctx, w, h) => {
      const pts = (brief.breadth || []).filter((row) => row && Number.isFinite(row.perf7));
      if (!pts.length) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Keine Reihe", 12, 28); return; }
      const range = paddedRange(pts.map((row) => row.perf7), true);
      const pct = (value) => fmtAxis(value) + " %";
      const box = plotBox(w, h, gutterFor(ctx, range.min, range.max, pct));
      const yOf = drawAxes(ctx, box, range.min, range.max, pts.map((row, i) => ({ t: (i + 0.5) / pts.length, label: row.symbol })), pct);
      const slot = box.iw / pts.length;
      const zero = yOf(0);
      pts.forEach((row, i) => {
        const y = yOf(row.perf7);
        ctx.fillStyle = row.perf7 >= 0 ? "#6ee7b7" : "#f87171";
        ctx.fillRect(box.left + i * slot + 2, Math.min(y, zero), Math.max(2, slot - 4), Math.max(1, Math.abs(zero - y)));
      });
    });
    drawSeries("cryptoOiChart", oi.series);
    const macro = DATA && DATA.macro && Array.isArray(DATA.macro.tiles) ? DATA.macro.tiles : [];
    const wanted = ["fed", "ecb", "tnx", "dxy", "spx", "gold", "oil", "vix"];
    $("#cryptoMacroTiles").innerHTML = wanted.map((id) => macro.find((tile) => tile.id === id)).filter(Boolean).map((tile) => {
      const change = tile.change == null ? "—" : ((tile.change > 0 ? "+" : "") + String(tile.change).replace(".", ","));
      return `<div class="tile"><div class="tile-label">${esc(tile.label)}</div><div class="tile-value">${esc(fmtMacro(tile.value, tile.unit))}</div><div class="tile-state">${esc(change)}</div></div>`;
    }).join("");
    if ($("#cryptoBriefHint")) $("#cryptoBriefHint").textContent = [brief.note || "", brief.missing && brief.missing.length ? "Nicht geladen: " + brief.missing.join(", ") + "." : ""].filter(Boolean).join(" ");
    const news = $("#cryptoNews");
    renderCryptoOnchain(brief.onchain);
    if (news) news.innerHTML = (brief.news || []).map((item) => {
      const when = item.published ? new Date(item.published).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "ohne Zeit";
      return `<article><h4><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a></h4><p>${esc(item.source || "")} · ${esc(when)} Berlin</p><p>${esc(item.summary || "")}</p></article>`;
    }).join("") || `<p class="hint">Keine Schlagzeilen im Datenstand.</p>`;
  }
  function renderCryptoOnchain(chain) {
    const summary = $("#cryptoOnchainSummary");
    if (!summary) return;
    if (!chain) {
      summary.textContent = "Die On-Chain-Lage fehlt in diesem Datenstand.";
      return;
    }
    const btc = (value) => value == null || !Number.isFinite(+value) ? "—" : Math.round(+value).toLocaleString("de-DE") + " BTC";
    const tiles = [
      ["MVRV", chain.mvrv && chain.mvrv.value != null ? chain.mvrv.value.toLocaleString("de-DE", { maximumFractionDigits: 3 }) : "—", chain.asOf ? "Stand " + chain.asOf : "Coin Metrics"],
      ["Realisierter Preis", chain.realizedPrice == null ? "—" : Math.round(chain.realizedPrice).toLocaleString("de-DE") + "\u00a0$", "Kurs geteilt durch MVRV"],
      ["Börsenbestand", btc(chain.exchangeReserve && chain.exchangeReserve.value), chain.exchangeReserve && chain.exchangeReserve.change7 != null ? "7 Tage " + fmtPct(chain.exchangeReserve.change7, 1) : "Coin Metrics"],
      ["Börsen-Nettofluss", chain.exchangeNet && chain.exchangeNet.last != null ? ((chain.exchangeNet.last > 0 ? "+" : "") + Math.round(chain.exchangeNet.last).toLocaleString("de-DE") + " BTC") : "—", "Zufluss minus Abfluss"],
      ["Angebot im Gewinn", chain.supplyProfitShare == null ? "—" : chain.supplyProfitShare.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " %", chain.supplyProfit && chain.supplyProfit.asOf ? "Stand " + chain.supplyProfit.asOf : "bitcoin-data"],
      ["Realisierte Verluste", chain.realizedLoss && chain.realizedLoss.value != null ? ((chain.realizedLoss.value > 0 ? "+" : "") + (chain.realizedLoss.value / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "\u00a0Mio.\u00a0$") : "—", chain.realizedLoss && chain.realizedLoss.asOf ? "Stand " + chain.realizedLoss.asOf : "bitcoin-data"],
      ["Stablecoin-Supply-Ratio", chain.ssr && chain.ssr.value != null ? chain.ssr.value.toLocaleString("de-DE", { maximumFractionDigits: 2 }) : "—", "BTC-Marktkapitalisierung / USDT+USDC"],
      ["Bitfinex-Longs", btc(chain.bitfinexLong && chain.bitfinexLong.value), chain.bitfinexLong && chain.bitfinexLong.change7 != null ? "7 Tage " + fmtPct(chain.bitfinexLong.change7, 1) : "Margin-Position"],
      ["Wochen-MACD", chain.weekly ? (chain.weekly.above ? "über Signal" : "unter Signal") : "—", chain.weekly ? (chain.weekly.rising ? "Histogramm steigt" : "Histogramm fällt") + " · Woche bis " + chain.weekly.week : "12 / 26 / 9"],
    ];
    $("#cryptoOnchainTiles").innerHTML = tiles.map(([label, value, state]) => `<div class="tile"><div class="tile-label">${esc(label)}</div><div class="tile-value">${esc(value)}</div><div class="tile-state">${esc(state)}</div></div>`).join("");
    summary.textContent = [
      chain.mvrv && chain.mvrv.value != null ? "MVRV " + chain.mvrv.value.toLocaleString("de-DE", { maximumFractionDigits: 3 }) : "",
      chain.flash ? "Der letzte Börsentag kann noch revidiert werden." : "",
      "Keine Anlageberatung.",
    ].filter(Boolean).join(" ");
    drawSeries("cryptoReserveChart", chain.exchangeReserve && chain.exchangeReserve.series);
    paintBars("cryptoNetflowChart", chain.exchangeNet && chain.exchangeNet.series);
    drawSeries("cryptoMvrvChart", chain.mvrv && chain.mvrv.series);
    drawSeries("cryptoProfitChart", chain.supplyProfit && chain.supplyProfit.series);
    drawSeries("cryptoSsrChart", chain.ssr && chain.ssr.series);
    paintBars("cryptoMacdChart", chain.weekly && chain.weekly.series);
    if ($("#cryptoOnchainHint")) $("#cryptoOnchainHint").textContent = chain.note || "";
    if ($("#cryptoOnchainGaps")) $("#cryptoOnchainGaps").textContent = chain.gaps && chain.gaps.length ? "Ohne freie Tagesquelle: " + chain.gaps.join(", ") + "." : "";
  }
  function renderCryptoDesk() {
    const tiles = $("#cryptoTiles");
    const assets = $("#cryptoAssets");
    if (!tiles || !assets) return;
    const desk = DATA && DATA.crypto && DATA.crypto.desk;
    if (!desk) {
      tiles.innerHTML = `<div class="tile"><div class="tile-label">Krypto</div><div class="tile-value">—</div><div class="tile-state">Kein Stand</div></div>`;
      assets.innerHTML = "";
      return;
    }
    const fear = desk.fear || {};
    tiles.innerHTML = [
      ["BTC-Dominanz", desk.dominanceBtc == null ? "—" : fmtPrice(desk.dominanceBtc, 2) + " %", "CoinGecko"],
      ["ETH-Dominanz", desk.dominanceEth == null ? "—" : fmtPrice(desk.dominanceEth, 2) + " %", "CoinGecko"],
      ["Marktkapitalisierung", fmtCap(desk.totalCap), desk.capChange24 == null ? "24h —" : "24h " + fmtPct(desk.capChange24, 1)],
      ["Ohne Bitcoin", fmtCap(desk.capExBtc), "ohne BTC und ETH " + fmtCap(desk.capExBtcEth)],
      ["Fear and Greed", fear.value == null ? "—" : String(fear.value), (fear.label || "—") + " · Kryptomarkt"],
      ["Volumen 24h", desk.volChange24 == null ? "—" : fmtPct(desk.volChange24, 1), "Änderung"],
    ].map(([label, value, state]) => `<div class="tile"><div class="tile-label">${esc(label)}</div><div class="tile-value">${esc(value)}</div><div class="tile-state">${esc(state)}</div></div>`).join("");
    renderCryptoBrief(desk);
    if ($("#cryptoDeskHint")) $("#cryptoDeskHint").textContent = desk.note || "";
    const stables = desk.stables || {};
    if ($("#cryptoStable")) $("#cryptoStable").textContent = `${fmtCap(stables.cap)} · 7 Tage ${stables.change7 == null ? "—" : fmtPct(stables.change7, 1)}. ${stables.note || ""}`;
    const charts = desk.charts || {};
    drawSeries("cryptoDomChart", charts.dominance);
    drawSeries("cryptoExChart", charts.capExBtc);
    drawSeries("cryptoFearChart", charts.fear || fear.series);
    assets.innerHTML = (desk.assets || []).map((asset) => {
      const funding = asset.funding == null ? "—" : (asset.funding * 100).toFixed(3).replace(".", ",") + " %";
      return `<article class="crypto-asset"><h3>${esc(asset.symbol)} <span class="muted">${esc(asset.name)}</span></h3>
        <p>${fmtPrice(asset.price, asset.price >= 100 ? 2 : 4)} · 1T ${fmtPct(asset.perf1, 1)} · 7T ${fmtPct(asset.perf7, 1)} · 30T ${fmtPct(asset.perf30, 1)}</p>
        <p>Fear and Greed ${asset.fear == null ? "—" : asset.fear} · ${esc(asset.fearLabel || "—")} · gilt für den Kryptomarkt</p>
        <p>${esc(asset.flow || "unklar")} ${asset.flowPct == null ? "" : fmtPct(asset.flowPct, 1)} · Volumen 7T ${asset.volChange7 == null ? "—" : fmtPct(asset.volChange7, 1)} · Funding ${funding}</p>
        <canvas class="macro-chart" data-coin-chart="${esc(asset.symbol)}" role="img" aria-label="Kurs ${esc(asset.symbol)}"></canvas><p class="chart-source">Quelle: CoinGecko</p></article>`;
    }).join("");
    (desk.assets || []).forEach((asset) => {
      const canvas = assets.querySelector(`[data-coin-chart="${asset.symbol}"]`);
      if (!canvas) return;
      paintCanvas(canvas, 160, (ctx, w, h) => {
        const pts = (asset.chart || []).filter((row) => row && Number.isFinite(row.v));
        if (pts.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Kein Chart", 12, 24); return; }
        const range = paddedRange(pts.map((row) => row.v));
        const box = plotBox(w, h, gutterFor(ctx, range.min, range.max));
        const yOf = drawAxes(ctx, box, range.min, range.max, timeTicks(pts, w));
        const xs = pts.map((_, i) => box.left + i / (pts.length - 1) * box.iw);
        strokeSeries(ctx, xs, pts.map((row) => yOf(row.v)), "#60a5fa", 1.5);
      });
    });
  }
  function renderCryptoScan() {
    const body = $("#cryptoScanTable tbody");
    const hint = $("#cryptoScanHint");
    const scan = DATA && DATA.crypto;
    if (!body) return;
    if (!scan || !Array.isArray(scan.coins) || !scan.coins.length) {
      body.innerHTML = `<tr><td colspan="10" class="muted">Kein Krypto-Screener im Datenstand.</td></tr>`;
      return;
    }
    if (hint) hint.textContent = `BTC-Dominanz ${scan.dominanceBtc ?? "—"} %. ${scan.unlockNote || "Token-Unlocks fehlen."}`;
    body.innerHTML = scan.coins.map((coin) => {
      const dilution = coin.circulating > 0 && coin.total > 0 ? Math.round(coin.circulating / coin.total * 100) + " %" : "—";
      const funding = coin.funding == null ? "—" : (coin.funding * 100).toFixed(3).replace(".", ",") + " %";
      return `<tr><td><strong>${esc(coin.symbol)}</strong> <span class="muted">${esc(coin.name)}</span></td><td>${fmtPrice(coin.price, coin.price >= 100 ? 2 : 4)}</td><td class="${pctClass(coin.perf1)}">${fmtPct(coin.perf1, 1)}</td><td class="${pctClass(coin.perf7)}">${fmtPct(coin.perf7, 1)}</td><td class="${pctClass(coin.perf30)}">${fmtPct(coin.perf30, 1)}</td><td class="${pctClass(coin.vsBtc7)}">${fmtPct(coin.vsBtc7, 1)}</td><td>${coin.dominance == null ? "—" : fmtPrice(coin.dominance, 2) + " %"}</td><td>${funding}</td><td>${esc(coin.trend || "—")}</td><td>${dilution}</td></tr>`;
    }).join("");
  }
  function renderAlarms() {
    const list = $("#alarmList");
    if (!list) return;
    const rows = universeRows();
    const breaks = rows.filter((row) => row.distHigh != null ? row.distHigh >= -2 : false).slice(0, 6);
    const martin = MARTIN || {};
    const nearHigh = (martin.leader || []).filter((row) => row.distHigh != null && row.distHigh >= -2).slice(0, 6);
    const pullbacks = rows.filter((row) => row.distEma9 != null && Math.abs(row.distEma9) <= 1.5 && (row.rs == null || row.rs >= 60)).slice(0, 6);
    const regime = (DATA.changes || []).filter((change) => change.tag === "REGIME");
    const items = [];
    if (regime.length) regime.forEach((change) => items.push(`<li><span class="tag">REGIME</span><span>${esc(change.text)}</span></li>`));
    const breakNames = (breaks.length ? breaks : nearHigh).map((row) => row.ticker);
    if (breakNames.length) items.push(`<li><span class="tag">AUSBRUCH</span><span>${breakNames.map((ticker) => tickerLink(ticker)).join(", ")} höchstens 2 % unter dem 52-Wochen-Hoch.</span></li>`);
    if (pullbacks.length) items.push(`<li><span class="tag">EMA9</span><span>${pullbacks.map((row) => tickerLink(row.ticker)).join(", ")} liegen an der EMA9.</span></li>`);
    list.innerHTML = items.join("") || `<li class="muted">Kein Ausbruch, kein EMA9-Rücksetzer und kein Regimewechsel im aktuellen Stand.</li>`;
  }

  function renderScreener() {
    const S = DATA.screener || [];
    $("#screenerTable tbody").innerHTML = S.map((r) => {
      const extra = scanOf(r.ticker);
      return `
      <tr>
        <td>${tickerLink(r.ticker)}</td><td>${fmtPrice(r.close)}</td>
        <td>${fmtPrice(r.rs1m, 0)}</td><td>${fmtPrice(r.atrExt, 1)}</td>
        <td class="${pctClass(r.distEma20)}">${fmtPct(r.distEma20,1)}</td>
        <td class="muted">${esc(r.narrative)}</td>
        <td class="${pctClass(extra.perf1m)}">${fmtPct(extra.perf1m, 1)}</td>
        <td class="${pctClass(extra.perf3m)}">${fmtPct(extra.perf3m, 1)}</td>
        <td class="${pctClass(extra.perf6m)}">${fmtPct(extra.perf6m, 1)}</td>
        <td>${extra.adr == null ? "—" : fmtPct(extra.adr, 1)}</td>
        <td>${extra.dv == null ? "—" : fmtPrice(extra.dv, 0) + " Mio."}</td>
        <td class="muted">${esc(setupMarks({ ...extra, rs: r.rs1m }))}</td>
      </tr>`;
    }).join("");
    renderMomentum();
    renderCorrection();
  }

  const MAP_QUAD = {
    leading: ["Führend", "Stärker als SPY über 1M und 3M"],
    weakening: ["Schwächer werdend", "3M stärker, 1M schwächer als SPY"],
    improving: ["Aufholend", "1M stärker, 3M schwächer als SPY"],
    lagging: ["Schwächelnd", "Schwächer als SPY über 1M und 3M"]
  };
  const MAP_DIR = { all: "Alle", rising: "Aufsteigend", falling: "Fallend", steady: "Unverändert", unknown: "Ohne Momentum" };

  function mapDomain(domain) {
    return domain && Number.isFinite(domain.min) && Number.isFinite(domain.max) && domain.step > 0 ? domain : { min: -5, max: 5, step: 2.5 };
  }
  function fmtPlaces(v) {
    if (!Number.isFinite(v)) return "—";
    const text = Number.isInteger(v) ? String(Math.abs(v)) : Math.abs(v).toFixed(1).replace(".", ",");
    if (v > 0) return "+" + text;
    if (v < 0) return "−" + text;
    return "0";
  }
  function fmtPp(v) {
    if (!Number.isFinite(v)) return "—";
    const text = Math.abs(v) < 0.05 ? "0,0" : Math.abs(v).toFixed(1).replace(".", ",");
    return v > 0.05 ? "+" + text : v < -0.05 ? "−" + text : text;
  }
  function mapPoint(id) {
    return (DATA.momentumMap?.points || []).find((point) => point.symbol === id) || null;
  }
  function showMapTip(dot) {
    const tip = $("#momMapTip");
    if (!tip) return;
    const point = mapPoint(dot?.dataset?.mapId || mapSelected);
    tip.textContent = point
      ? `${point.name} (${point.symbol}): 1M ${fmtPp(point.x)} PP, 3M ${fmtPp(point.y)} PP, RS ${point.rs ?? "—"}, 5T ${fmtPlaces(point.momentum)} Plätze`
      : "Punkt berühren oder mit Tab auswählen. Ein Klick hält die Werte fest.";
  }
  function renderMomentumMap() {
    const host = $("#momMapBody");
    if (!host) return;
    const all = DATA.momentumMap?.points || [];
    if (!all.length) {
      host.innerHTML = `<p class="hint">Noch keine Themen-ETFs im Datenstand. Die Karte erscheint nach dem nächsten Datenlauf.</p>`;
      return;
    }
    if (mapFilter !== "all" && !all.some((point) => point.direction === mapFilter)) mapFilter = "all";
    const visible = mapFilter === "all" ? all : all.filter((point) => point.direction === mapFilter);
    if (mapSelected && !visible.some((point) => point.symbol === mapSelected)) mapSelected = null;
    const W = 760, H = 480, L = 56, R = 16, T = 34, B = 42, pw = W - L - R, ph = H - T - B;
    const xd = mapDomain(DATA.momentumMap.xDomain), yd = mapDomain(DATA.momentumMap.yDomain);
    const sx = (v) => L + (v - xd.min) / (xd.max - xd.min) * pw;
    const sy = (v) => T + (yd.max - v) / (yd.max - yd.min) * ph;
    const zx = sx(0), zy = sy(0);
    const ticks = (domain, vertical) => {
      let out = "";
      for (let v = domain.min, i = 0; v <= domain.max + domain.step / 100 && i < 30; v += domain.step, i++) {
        const n = Math.abs(v) < 1e-9 ? 0 : v;
        const label = Number.isInteger(n) ? String(n) : n.toFixed(1);
        out += vertical
          ? `<line class="map-grid" x1="${L}" x2="${W - R}" y1="${sy(n)}" y2="${sy(n)}"/><text class="map-tick" x="${L - 8}" y="${sy(n) + 4}" text-anchor="end">${label}</text>`
          : `<line class="map-grid" x1="${sx(n)}" x2="${sx(n)}" y1="${T}" y2="${H - B}"/><text class="map-tick" x="${sx(n)}" y="${H - B + 18}" text-anchor="middle">${label}</text>`;
      }
      return out;
    };
    const rect = (key, x, y, w, h) => `<rect class="map-quadrant ${key}" x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}"/>`;
    const qlabel = (key, x, y, anchor) => `<text class="map-quadrant-label" x="${x}" y="${y}" text-anchor="${anchor}">${MAP_QUAD[key][0]} · ${visible.filter((point) => point.quadrant === key).length}<tspan class="map-quadrant-note" x="${x}" dy="14">${MAP_QUAD[key][1]}</tspan></text>`;
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const occupied = [
      { left: L, right: L + 210, top: T, bottom: T + 36 },
      { left: W - R - 230, right: W - R, top: T, bottom: T + 36 },
      { left: L, right: L + 230, top: H - B - 40, bottom: H - B },
      { left: W - R - 250, right: W - R, top: H - B - 40, bottom: H - B }
    ];
    visible.forEach((point) => occupied.push({ left: sx(point.x) - 8, right: sx(point.x) + 8, top: sy(point.y) - 8, bottom: sy(point.y) + 8 }));
    const labels = new Map();
    [...visible].sort((a, b) => Number(b.symbol === mapSelected) - Number(a.symbol === mapSelected) || (Math.abs(b.x) + Math.abs(b.y)) - (Math.abs(a.x) + Math.abs(a.y))).forEach((point) => {
      const cx = sx(point.x), cy = sy(point.y), width = point.symbol.length * 7 + 4;
      const options = [[cx + 12, cy - 6, "start"], [cx - 12, cy - 6, "end"], [cx, cy - 14, "middle"], [cx, cy + 18, "middle"]];
      for (const [x, y, anchor] of options) {
        const start = x - (anchor === "end" ? width : anchor === "middle" ? width / 2 : 0);
        const box = { left: start - 2, right: start + width + 2, top: y - 12, bottom: y + 3 };
        if (box.left < L || box.right > W - R || box.top < T || box.bottom > H - B || occupied.some((other) => overlaps(box, other))) continue;
        labels.set(point.symbol, { x, y, anchor });
        occupied.push(box);
        break;
      }
    });
    const trailOf = (point) => {
      if (!mapTrails || !point.trail || point.trail.length < 2) return "";
      const from = point.trail[0];
      const x = sx(point.x), y = sy(point.y), fx = sx(from.x), fy = sy(from.y);
      const len = Math.hypot(x - fx, y - fy);
      if (len < 10) return "";
      const dx = (x - fx) / len, dy = (y - fy) / len;
      const color = point.direction === "falling" || point.direction === "steady" ? point.direction : "rising";
      return `<g class="map-trail ${color}" aria-hidden="true"><circle class="map-trail-origin" cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="3"/><line x1="${(fx + dx * 4).toFixed(1)}" y1="${(fy + dy * 4).toFixed(1)}" x2="${(x - dx * 10).toFixed(1)}" y2="${(y - dy * 10).toFixed(1)}" marker-end="url(#mom-arrow-${color})"/></g>`;
    };
    const dots = [...visible].sort((a, b) => Number(a.symbol === mapSelected) - Number(b.symbol === mapSelected)).map((point) => {
      const x = sx(point.x), y = sy(point.y), label = labels.get(point.symbol);
      const text = label ? `<text class="map-dot-label" x="${label.x.toFixed(1)}" y="${label.y.toFixed(1)}" text-anchor="${label.anchor}">${esc(point.symbol)}</text>` : "";
      return `<g class="map-point${point.symbol === mapSelected ? " selected" : ""}" data-map-id="${esc(point.symbol)}" tabindex="0" role="button" aria-label="${esc(point.name)} ${esc(point.symbol)}, 1M ${fmtPp(point.x)} Prozentpunkte, 3M ${fmtPp(point.y)} Prozentpunkte">${trailOf(point)}<circle class="map-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12"/><circle class="map-dot ${esc(point.direction || "unknown")}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5"/>${text}</g>`;
    }).join("");
    const markers = ["rising", "falling", "steady"].map((color) => `<marker id="mom-arrow-${color}" viewBox="0 -4 9 8" refX="8" refY="0" markerWidth="8" markerHeight="8" orient="auto" markerUnits="userSpaceOnUse"><path class="map-arrow ${color}" d="M0 -3.5L8 0L0 3.5Z"/></marker>`).join("");
    const filterKeys = Object.entries(MAP_DIR).filter(([key]) => key === "all" || all.some((point) => point.direction === key)).map(([key]) => key);
    const filterLabel = (key) => {
      const count = key === "all" ? all.length : all.filter((point) => point.direction === key).length;
      return `${key === "all" ? "" : `<i class="map-key ${key}" aria-hidden="true"></i>`}${MAP_DIR[key]} ${count}`;
    };
    let controls = host.querySelector("#momMapControls");
    let canvas = host.querySelector("#momMapCanvas");
    if (!controls || !canvas) {
      host.innerHTML = `<div id="momMapControls"></div><div id="momMapCanvas"></div>`;
      controls = host.querySelector("#momMapControls");
      canvas = host.querySelector("#momMapCanvas");
    }
    const desired = filterKeys.join(",");
    const current = [...controls.querySelectorAll("[data-map-filter]")].map((button) => button.dataset.mapFilter).join(",");
    if (current !== desired || !controls.querySelector("#momMapTrails")) {
      controls.innerHTML = `<div class="map-filters" role="group" aria-label="Momentum-Map filtern">${filterKeys.map((key) => {
        const on = mapFilter === key;
        return `<button type="button" class="pill${on ? " active" : ""}" data-map-filter="${key}" aria-pressed="${on}">${filterLabel(key)}</button>`;
      }).join("")}<label class="map-trail-toggle"><input type="checkbox" id="momMapTrails"${mapTrails ? " checked" : ""}> Pfeile · 5T</label></div>`;
    } else {
      controls.querySelectorAll("[data-map-filter]").forEach((button) => {
        const on = button.dataset.mapFilter === mapFilter;
        button.classList.toggle("active", on);
        button.setAttribute("aria-pressed", String(on));
        button.innerHTML = filterLabel(button.dataset.mapFilter);
      });
      const box = controls.querySelector("#momMapTrails");
      if (box && box.checked !== mapTrails) box.checked = mapTrails;
    }
    const chosen = mapPoint(mapSelected);
    canvas.innerHTML = `<p class="map-axis-note">↑ 3M vs. SPY · Prozentpunkte${DATA.momentumMap.asOf ? ` · Stand ${esc(DATA.momentumMap.asOf)}` : ""}</p><p class="hint map-scroll-hint">Auf schmalen Bildschirmen die Karte seitlich schieben.</p><div class="map-plot"><svg class="momentum-map-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Momentum-Map, 1 Monat gegen 3 Monate gegenüber SPY"><defs>${markers}</defs>${rect("weakening", L, T, zx - L, zy - T)}${rect("leading", zx, T, W - R - zx, zy - T)}${rect("lagging", L, zy, zx - L, H - B - zy)}${rect("improving", zx, zy, W - R - zx, H - B - zy)}${ticks(xd, false)}${ticks(yd, true)}<line class="map-zero" x1="${zx}" x2="${zx}" y1="${T}" y2="${H - B}"/><line class="map-zero" x1="${L}" x2="${W - R}" y1="${zy}" y2="${zy}"/>${qlabel("weakening", L + 10, T + 16, "start")}${qlabel("leading", W - R - 10, T + 16, "end")}${qlabel("lagging", L + 10, H - B - 28, "start")}${qlabel("improving", W - R - 10, H - B - 28, "end")}${dots}<text class="map-axis-title" x="${W - R}" y="${H - 8}" text-anchor="end">1M vs. SPY · Prozentpunkte →</text></svg></div><p class="hint map-detail" id="momMapTip">${chosen ? esc(`${chosen.name} (${chosen.symbol}): 1M ${fmtPp(chosen.x)} PP, 3M ${fmtPp(chosen.y)} PP, RS ${chosen.rs ?? "—"}, 5T ${fmtPlaces(chosen.momentum)} Plätze`) : "Punkt berühren oder mit Tab auswählen. Ein Klick hält die Werte fest."}</p>`;
    const plot = canvas.querySelector(".map-plot");
    if (plot && plot.scrollWidth > plot.clientWidth + 8) plot.scrollLeft = (plot.scrollWidth - plot.clientWidth) * 0.68;
  }

  function renderMomentum() {
    renderMomentumMap();
    const perfMin = Number($("#momPerf")?.value ?? 10);
    const atrMin = Number($("#momVol")?.value ?? 1.2);
    const rsMin = Number($("#momRs")?.value ?? 70);
    const extra = screenExtras("mom");
    let rows = universeRows().filter((r) => passScreen(r, perfMin, rsMin, atrMin, extra));
    rows.sort((a, b) => (b.perf1m ?? b.rs ?? 0) - (a.perf1m ?? a.rs ?? 0));
    const tb = $("#momTable tbody");
    if (tb) {
      tb.innerHTML = rows.slice(0, 40).map((r) => {
        const strength = strengthCell(r);
        return `<tr>
          <td>${tickerLink(r.ticker)}</td>
          <td>${fmtPrice(r.close)}</td>
          <td>${strength}</td>
          <td>${r.atrExt != null ? fmtPrice(r.atrExt, 1) : "—"}</td>
          <td class="${pctClass(r.dist)}">${r.dist != null ? fmtPct(r.dist, 1) : "—"}</td>
          <td class="muted">${esc(r.theme)}</td>
          <td class="muted">${esc(r.source)}</td>
          <td>${r.adr == null ? "—" : fmtPct(r.adr, 1)}</td>
          <td>${r.dv == null ? "—" : fmtPrice(r.dv, 0) + " Mio."}</td>
          <td>${r.vol1w == null ? "—" : fmtPct(r.vol1w, 1)}</td>
          <td class="muted">${esc(setupMarks(r))}</td>
        </tr>`;
      }).join("") || `<tr><td colspan="11" class="muted">Keine Treffer – Filter lockern oder Datenlauf abwarten.</td></tr>`;
    }
    const c = $("#momCount");
    if (c) c.textContent = `${rows.length} Treffer · sortiert nach Stärke · Universum ${universeRows().length} Titel`;
  }

  function renderCorrection() {
    const perfMin = Number($("#corrPerf")?.value ?? 10);
    const atrMin = Number($("#corrAdr")?.value ?? 1.5);
    const rsMin = Number($("#corrRs")?.value ?? 60);
    const extra = screenExtras("corr");
    let rows = universeRows().filter((r) => passCorrection(r, perfMin, rsMin, atrMin, extra));
    rows.sort((a, b) => (b.perfFromLow ?? b.rs ?? 0) - (a.perfFromLow ?? a.rs ?? 0));
    const tb = $("#corrTable tbody");
    if (tb) {
      tb.innerHTML = rows.slice(0, 30).map((r) => {
        const strength = strengthCell(r);
        return `<tr>
          <td>${tickerLink(r.ticker)}</td>
          <td>${fmtPrice(r.close)}</td>
          <td>${r.perfFromLow != null ? fmtPct(r.perfFromLow, 1) + " · RS " + fmtPrice(r.rs, 0) : strength}</td>
          <td>${r.atrExt != null ? fmtPrice(r.atrExt, 1) : "—"}</td>
          <td class="muted">${esc(r.theme)}</td>
          <td>${r.adr == null ? "—" : fmtPct(r.adr, 1)}</td>
          <td>${r.dv == null ? "—" : fmtPrice(r.dv, 0) + " Mio."}</td>
          <td class="muted">${esc(setupMarks(r))}</td>
        </tr>`;
      }).join("") || `<tr><td colspan="8" class="muted">Keine Treffer.</td></tr>`;
    }
    const c = $("#corrCount");
    if (c) c.textContent = `${rows.length} Gewinner seit dem Tief der letzten 20 Sitzungen`;

    // theme clusters
    const themes = {};
    rows.forEach((r) => {
      const t = (r.theme || "Sonstige").trim() || "Sonstige";
      themes[t] = (themes[t] || 0) + 1;
    });
    const ranked = Object.entries(themes).sort((a, b) => b[1] - a[1]);
    const box = $("#corrThemes");
    if (box) {
      box.innerHTML = ranked.length
        ? ranked.map(([name, n]) => `<span class="theme-chip">${esc(name)} <b>${n}</b></span>`).join("")
        : `<span class="hint">Noch keine Cluster – Filter anpassen.</span>`;
    }
  }

  function setCorrStep(n) {
    document.querySelectorAll("#corrSteps .scr-step").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.step) === n);
    });
    const body = $("#corrStepBody");
    if (body) body.innerHTML = CORR_STEPS[n] || "";
  }

  function setScrTab(tab) {
    scrTab = tab;
    document.querySelectorAll("#scrTabs [data-scr-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.scrTab === tab);
    });
    const map = {
      strength: "#scrPanelStrength",
      momentum: "#scrPanelMomentum",
      correction: "#scrPanelCorrection",
      episodic: "#scrPanelEpisodic"
    };
    Object.entries(map).forEach(([k, sel]) => {
      const el = $(sel);
      if (el) el.hidden = k !== tab;
    });
    if (tab === "momentum") renderMomentum();
    if (tab === "episodic") renderEpisodic();
    if (tab === "correction") {
      renderCorrection();
      if (!$("#corrStepBody")?.dataset.ready) {
        setCorrStep(1);
        if ($("#corrStepBody")) $("#corrStepBody").dataset.ready = "1";
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // TRADE CALCULATOR (1- & 2-STOP)
  // ═══════════════════════════════════════════════════════════
  let calcDir = "long", calcCcy = "USD", twoStop = false, calcProfile = "eigen";

  function calcDecimal(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    const [digits, exponent = "0"] = value.toLowerCase().split("e");
    const [whole, fraction = ""] = digits.split(".");
    return { units: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
  }

  function calcFormat(units, scale, minDecimals = 0) {
    const sign = units < 0n ? "-" : "";
    const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, "0");
    const whole = scale ? digits.slice(0, -scale) : digits;
    const fraction = (scale ? digits.slice(-scale).replace(/0+$/, "") : "").padEnd(minDecimals, "0");
    return sign + BigInt(whole).toLocaleString("de-DE") + (fraction ? "," + fraction : "");
  }

  function calcRound(numerator, denominator) {
    return (2n * numerator + denominator) / (2n * denominator);
  }

  function calcPosition() {
    $$("#dirLong, #dirShort, [data-ccy], #stopSingle, #stopTwo")
      .forEach((button) => button.setAttribute("aria-pressed", String(button.classList.contains("active"))));
    const inputs = {
      entry: $("#calcEntry").value, stop1: $("#calcStop").value, stop2: $("#calcStop2").value,
      risk: $("#calcRisk").value, account: $("#calcAccount").value
    };
    const [entryValue, stop1Value, stop2Value, riskValue, accountValue] = [
      calcDecimal(inputs.entry), calcDecimal(inputs.stop1), twoStop ? calcDecimal(inputs.stop2) : null,
      calcDecimal(inputs.risk), calcDecimal(inputs.account)
    ];
    const allocation = $("#calcStop1Pct").value;
    const stop1Pct = Number(allocation);
    const validAllocation = allocation !== "" && Number.isInteger(stop1Pct) && stop1Pct >= 0 && stop1Pct <= 100;
    const dir = calcDir === "long" ? 1n : -1n;
    const planWrap = $("#stopPlanWrap"), plan = $("#stopPlanTable tbody"), targets = $("#rrGrid");

    // Work in a common integer unit, so decimal prices and the budget compare exactly.
    const scale = Math.max(0, ...[entryValue, stop1Value, stop2Value, riskValue, accountValue].map((v) => v?.scale ?? 0));
    const asUnits = (v) => v ? v.units * 10n ** BigInt(scale - v.scale) : 0n;
    const [entry, stop1, stop2, risk, account] = [entryValue, stop1Value, stop2Value, riskValue, accountValue].map(asUnits);
    const risk1 = dir * (entry - stop1), risk2 = twoStop ? dir * (entry - stop2) : risk1;
    const warn = $("#calcWarn"), msgs = [];
    { const e = earnInfo(($("#calcTicker")?.value || "").trim().toUpperCase()); if (e && e.days <= 7) msgs.push(`Earnings ${dDE(e.date)} ${e.hour} (${e.days === 0 ? "heute" : "in " + e.days + " Tagen"}) – Gap-Risiko über den Stop hinaus.`); }
    if (!entryValue) msgs.push("Entry muss größer als 0 sein.");
    if (!stop1Value) msgs.push(inputs.stop1 === "" ? "Stop 1 fehlt." : "Stop 1 muss größer als 0 sein.");
    else if (entryValue && risk1 <= 0n) msgs.push("Stop liegt auf der falschen Seite des Entry.");
    if (twoStop) {
      if (!stop2Value) msgs.push(inputs.stop2 === "" ? "Stop 2 fehlt." : "Stop 2 muss größer als 0 sein.");
      else if (entryValue && risk2 <= 0n) msgs.push("Stop 2 liegt auf der falschen Seite des Entry.");
      else if (entryValue && stop1Value && risk1 > 0n && risk2 <= risk1) msgs.push("Stop 2 muss weiter vom Entry entfernt sein als Stop 1.");
      if (!validAllocation) msgs.push("Der Zielanteil am Stop 1 muss eine ganze Zahl von 0 bis 100 % sein.");
    }
    if (!riskValue) msgs.push("Max. Risiko muss größer als 0 sein.");
    if (!entryValue || !stop1Value || risk1 <= 0n || !riskValue ||
        (twoStop && (!stop2Value || risk2 <= risk1 || !validAllocation))) {
      ["calcShares","calcPositionValue","calcRiskPerShare","calcAccountPct","calcMaxLoss"].forEach((i) => ($("#" + i).textContent = "—"));
      targets.innerHTML = "";
      plan.innerHTML = "";
      planWrap.style.display = "none";
      warn.textContent = msgs.join(" ");
      return;
    }

    const nearPct = twoStop ? BigInt(stop1Pct) : 100n;
    const atStop1 = (n) => n * nearPct / 100n;
    const loss = (n) => n * risk2 - atStop1(n) * (risk2 - risk1);
    // Rounding the near allocation down can only increase loss versus the
    // unrounded weighted estimate. Each extra share costs either risk1 or risk2.
    let hi = risk * 100n / (nearPct * risk1 + (100n - nearPct) * risk2);
    let lo = loss(hi) <= risk ? hi : 0n;
    while (lo < hi) {
      const mid = (lo + hi + 1n) / 2n;
      if (loss(mid) <= risk) lo = mid;
      else hi = mid - 1n;
    }
    const shares = lo, maxLoss = loss(shares);

    const posValue = shares * entry;
    if (account > 0n && posValue > account) msgs.push("Positionswert übersteigt das Konto (Hebel nötig).");
    else if (account > 0n && posValue * 4n > account) msgs.push("Positionsgewicht > 25 % – Konzentrationsrisiko.");
    if (shares === 0n) msgs.push("Das Risikobudget reicht nicht für ein Stück.");
    const adrRaw = $("#calcAdr")?.value ?? "";
    const adr = adrRaw === "" ? null : Number(adrRaw);
    const stopPct = entry > 0n ? Number(risk1) / Number(entry) * 100 : null;
    const posPct = account > 0n ? Number(posValue) / Number(account) * 100 : null;
    if (calcProfile === "qulla") {
      if (posPct > 30) msgs.push("Über 30 % overnight (Qullamaggie-Grenze, P).");
      if (adr > 0 && stopPct > adr) msgs.push("Stop breiter als 1× ADR.");
    } else if (calcProfile === "luk") {
      if (adr > 0 && stopPct > adr / 2) msgs.push("Stop über ½ ADR.");
      if (stopPct > 5) msgs.push("Stop über 5 %.");
      if (posPct > 35) msgs.push("Position über 35 % (Luk-Short-Cap, C).");
    }
    warn.textContent = msgs.join(" ");

    const money = (n) => n < 0n ? "-" + sym() + calcFormat(-n, scale) : sym() + calcFormat(n, scale);
    const ratioScale = Math.max(4, scale);
    const ratioFactor = 10n ** BigInt(ratioScale - scale);
    const perShare = (n) => calcRound(n * ratioFactor, shares);
    $("#calcShares").textContent = calcFormat(shares, 0);
    $("#calcPositionValue").textContent = money(posValue);
    $("#calcRiskPerShare").textContent = shares > 0n ? sym() + calcFormat(perShare(maxLoss), ratioScale, 2)
      : twoStop ? "—" : sym() + calcFormat(risk1, scale, 2);
    $("#calcAccountPct").textContent = account > 0n ? calcFormat(calcRound(posValue * 1000n, account), 1, 1) + "%" : "—";
    $("#calcMaxLoss").textContent = money(maxLoss);

    // Stop plan table
    if (twoStop && shares > 0n) {
      planWrap.style.display = "block";
      const s1Shares = atStop1(shares);
      const s2Shares = shares - s1Shares;
      const nearShare = calcRound(s1Shares * 1000n, shares);
      const actualPct = (count, tenths) => count === 0n ? "0%" : count === shares ? "100%" :
        tenths === 0n ? "&lt;0,1%" : tenths === 1000n ? "&gt;99,9%" : calcFormat(tenths, 1) + "%";
      const stopRow = (label, price, count, tenths, pnl) => `<tr>
        <td>${label}</td><td>${calcFormat(price, scale, 2)}</td><td>${calcFormat(count, 0)}</td>
        <td>${actualPct(count, tenths)}</td><td class="${pnl < 0n ? "neg" : ""}">${money(pnl)}</td>
      </tr>`;
      plan.innerHTML = `
        ${stopRow("Stop 1", stop1, s1Shares, nearShare, -s1Shares * risk1)}
        ${stopRow("Stop 2", stop2, s2Shares, 1000n - nearShare, -s2Shares * risk2)}
        <tr>
          <td><strong>Gesamt</strong></td><td></td><td><strong>${calcFormat(shares, 0)}</strong></td>
          <td>100%</td><td class="neg"><strong>${money(-maxLoss)}</strong></td>
        </tr>`;
    } else {
      plan.innerHTML = "";
      planWrap.style.display = "none";
    }

    // 1R uses the same actual stop loss and whole-share split as the plan.
    targets.innerHTML = shares === 0n ? "" : [1n, 2n, 3n, 5n, 10n].map((m) => {
      const pnl = maxLoss * m;
      const target = entry * shares + dir * pnl;
      return `<div class="rr-item">
        <div class="rr-label">${m}R</div>
        <div class="rr-price">${target < 0n ? "—" : calcFormat(perShare(target), ratioScale, 2)}</div>
        <div class="rr-pnl${target < 0n ? "" : " pos"}">${target < 0n ? "—" : "+" + money(pnl)}</div>
      </div>`;
    }).join("");

    // Persist
    try {
      localStorage.setItem("pulse_calc", JSON.stringify({
        ...inputs, stop1Pct: validAllocation ? stop1Pct : 50, calcDir, calcCcy, twoStop
      }));
    } catch (_) {}
  }

  function loadCalcPrefs() {
    try {
      const s = JSON.parse(localStorage.getItem("pulse_calc") || "null");
      if (!s) return;
      if (s.entry) $("#calcEntry").value = s.entry;
      if (s.stop1) $("#calcStop").value = s.stop1;
      if (s.stop2 != null) $("#calcStop2").value = s.stop2;
      if (s.stop1Pct != null) $("#calcStop1Pct").value = s.stop1Pct;
      if (s.risk) $("#calcRisk").value = s.risk;
      if (s.account != null) $("#calcAccount").value = s.account;
      if (s.calcDir) {
        calcDir = s.calcDir;
        $("#dirLong").classList.toggle("active", calcDir === "long");
        $("#dirShort").classList.toggle("active", calcDir === "short");
      }
      if (s.calcCcy) {
        calcCcy = s.calcCcy;
        $$("[data-ccy]").forEach((b) => b.classList.toggle("active", b.dataset.ccy === calcCcy));
      }
      if (s.twoStop) {
        twoStop = true;
        $("#stopTwo").classList.add("active");
        $("#stopSingle").classList.remove("active");
        $("#stop2Row").style.display = "grid";
      }
    } catch (_) {}
  }

  // ═══════════════════════════════════════════════════════════
  // BINDINGS + INIT
  // ═══════════════════════════════════════════════════════════
  function updateClock() {
    const now = new Date();
    $("#clock").textContent = now.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    $("#dateStr").textContent = now.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "long", year: "numeric", month: "long", day: "numeric" }) + " · Berlin";
  }

  function initScrollspy() {
    const nav = $("#jumpNav");
    const links = $$(".jump-nav a");
    const sections = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
    if (!nav || sections.length < 2) return;
    let current = "";
    let frame = 0;
    let stickUntil = 0;
    const bar = $("#jumpBar") || nav;
    const pin = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      const x = Math.round(vv.offsetLeft);
      const y = Math.round(vv.offsetTop);
      const next = x || y ? "translate(" + x + "px, " + y + "px)" : "";
      if (bar.style.transform !== next) bar.style.transform = next;
      const width = Math.round(vv.width) + "px";
      if (bar.style.width !== width) bar.style.width = width;
      const chatPanel = $("#chatPanel");
      if (chatPanel) {
        if (chatPanel.style.transform !== next) chatPanel.style.transform = next;
        const pw = Math.min(400, Math.max(160, Math.round(vv.width) - 16));
        const width = pw + "px";
        const left = Math.max(8, Math.round(vv.width) - pw - 8) + "px";
        const maxH = Math.max(180, Math.round(vv.height) - 76) + "px";
        if (chatPanel.style.width !== width) chatPanel.style.width = width;
        if (chatPanel.style.left !== left) chatPanel.style.left = left;
        if (chatPanel.style.maxHeight !== maxH) chatPanel.style.maxHeight = maxH;
      }
    };
    const mark = (id) => {
      if (!id || id === current) return;
      current = id;
      let active = null;
      for (const link of links) {
        const on = link.getAttribute("href") === "#" + id;
        link.classList.toggle("active", on);
        if (on) { link.setAttribute("aria-current", "true"); active = link; }
        else link.removeAttribute("aria-current");
      }
      if (!active) return;
      const live = $("#jumpLive");
      if (live) {
        const num = active.querySelector("b");
        const name = active.querySelector("span");
        live.textContent = "Bereich " + (num ? num.textContent : "") + ", " + (name ? name.textContent : active.textContent);
      }
      const navBox = nav.getBoundingClientRect();
      const box = active.getBoundingClientRect();
      if (box.left < navBox.left + 2 || box.right > navBox.right - 2) {
        nav.scrollLeft = Math.max(0, active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2);
      }
    };
    const scrollToId = (id) => {
      const target = document.getElementById(id);
      if (!target) return;
      const root = document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      const edge = (bar || nav).getBoundingClientRect().bottom;
      window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.scrollY - edge - 12));
      root.style.scrollBehavior = previous;
    };
    const focusSection = (id) => {
      stickUntil = performance.now() + 700;
      mark(id);
      scrollToId(id);
      setTimeout(() => { stickUntil = 0; schedule(); }, 740);
    };
    const jump = (id) => {
      const next = "#" + id;
      if (location.hash === next) history.replaceState(null, "", next);
      else history.pushState(null, "", next);
      focusSection(id);
    };
    window.addEventListener("hashchange", () => {
      const id = location.hash.replace(/^#/, "");
      if (id && document.getElementById(id)) focusSection(id);
      else { stickUntil = 0; schedule(); }
    });
    nav?.addEventListener("click", (e) => {
      const link = e.target.closest("a[href^='#']");
      const id = link && (link.getAttribute("href") || "").slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      jump(id);
    });
    document.addEventListener("click", (e) => {
      const detail = e.target.closest("[data-detail]");
      if (detail) { e.preventDefault(); showTicker(detail.dataset.detail); return; }
      const link = e.target.closest("a.ov-detail[href^='#']");
      const id = link && (link.getAttribute("href") || "").slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      jump(id);
    });
    const apply = () => {
      frame = 0;
      pin();
      if (performance.now() < stickUntil || !sections.length) return;
      const edge = (bar || nav).getBoundingClientRect().bottom;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let id = sections[0].id;
      if (atEnd) id = sections.at(-1).id;
      else for (const section of sections) if (section.getBoundingClientRect().top <= edge + 72) id = section.id;
      mark(id);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };
    document.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule, { passive: true });
    if (window.visualViewport) {
      visualViewport.addEventListener("scroll", schedule, { passive: true });
      visualViewport.addEventListener("resize", schedule, { passive: true });
    }
    if (typeof IntersectionObserver === "function") {
      const watch = new IntersectionObserver(() => schedule(), { rootMargin: "-52px 0px -45% 0px", threshold: [0, 0.15, 0.4] });
      sections.forEach((section) => watch.observe(section));
    }
    apply();
    const opening = location.hash.replace(/^#/, "");
    if (opening && document.getElementById(opening)) focusSection(opening);
  }

  // ── Watchlist (localStorage) ───────────────────────────────
  function getWatchlist() {
    try { const list = JSON.parse(localStorage.getItem("pulse_watch") || "[]"); return Array.isArray(list) ? list : []; } catch { return []; }
  }
  function setWatchlist(list) {
    try { localStorage.setItem("pulse_watch", JSON.stringify(list)); } catch (_) {}
  }
  let wlRun = 0;
  function lookupUniverse(sym) {
    const hit = UNIVERSE.find((x) => x && x.ticker === sym);
    if (!hit || hit.price == null) return null;
    return { ok: true, price: hit.price, d1: hit.d1, w1: hit.w1, src: "data.json" };
  }
  async function renderWatchlist() {
    const run = ++wlRun;
    const list = getWatchlist().filter((t) => typeof t === "string" && /^[A-Z0-9.=^-]{1,12}$/.test(t));
    const tbody = $("#watchTable tbody");
    if (!tbody) return;
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="muted">Noch keine Ticker – z.B. AAPL, MSFT, NVDA</td></tr>`;
      return;
    }
    tbody.innerHTML = list.map((t) => `<tr data-sym="${t}"><td><strong>${t}</strong><small class="watch-source muted">Lädt …</small></td><td>—</td><td>—</td><td><button class="btn watch-del" data-sym="${t}" aria-label="${t} entfernen">✕</button></td></tr>`).join("");
    const show = (row, q) => {
      const source = q.ok ? (q.src === "data.json" ? (DEMO ? "Demo-Daten" : "Datenstand") : "Yahoo direkt") : "Kein Kurs verfügbar";
      row.querySelector(".watch-source").textContent = source;
      row.children[1].textContent = q.ok ? fmtPrice(q.price) : "—";
      row.children[2].textContent = q.ok ? fmtPct(q.d1) : "—";
      row.children[2].className = pctClass(q.d1);
    };
    const pending = Array.from(tbody.rows).filter((row) => {
      const local = lookupUniverse(row.dataset.sym);
      if (local) show(row, local);
      return !local;
    });
    const worker = async () => {
      while (run === wlRun && pending.length) {
        const row = pending.shift();
        const q = await fetchYahoo(row.dataset.sym);
        if (run === wlRun) show(row, q);
      }
    };
    await Promise.all(pending.slice(0, 3).map(worker));
  }

  function calcExpectancy() {
    const wr = (parseFloat($("#expWinrate")?.value) || 0) / 100;
    const avgW = parseFloat($("#expAvgWin")?.value) || 0;
    const avgL = parseFloat($("#expAvgLoss")?.value) || 0;
    const trades = parseFloat($("#expTrades")?.value) || 0;
    const exp = wr * avgW - (1 - wr) * avgL;
    const month = exp * trades;
    const el = $("#expResult");
    const em = $("#expMonth");
    if (el) { el.textContent = (exp >= 0 ? "+" : "") + exp.toFixed(2) + "R"; el.className = "result-value sm " + (exp >= 0 ? "pos" : "neg"); }
    if (em) { let x = document.getElementById("expExtra"); if (!x) { x = document.createElement("p"); x.id = "expExtra"; x.className = "hint"; em.parentElement.appendChild(x); }
      const be = avgW + avgL > 0 ? avgL / (avgW + avgL) * 100 : null, pf = (1 - wr) * avgL > 0 ? (wr * avgW) / ((1 - wr) * avgL) : null;
      x.textContent = `Break-even-Winrate bei diesem Gewinn/Verlust-Verhältnis: ${be == null ? "—" : be.toFixed(0) + " %"} · Profit Factor: ${pf == null ? "—" : pf.toFixed(2).replace(".", ",")}`; }
    if (em) { em.textContent = (month >= 0 ? "+" : "") + month.toFixed(1) + "R"; em.className = "result-value sm " + (month >= 0 ? "pos" : "neg"); }
  }

  function bindUI() {
    $$("#narrRanking .btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        narrMode = btn.dataset.mode;
        $$("#narrRanking .btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderNarratives();
      });
    });
    $$("#oppFilters .pill").forEach((p) => {
      p.addEventListener("click", () => {
        oppFilter = p.dataset.filter;
        $$("#oppFilters .pill").forEach((x) => x.classList.toggle("active", x === p));
        renderOpportunities();
      });
    });
    $("#scrTabs")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-scr-tab]");
      if (b) setScrTab(b.dataset.scrTab);
    });
    $("#corrSteps")?.addEventListener("click", (e) => {
      const s = e.target.closest(".scr-step");
      if (s) setCorrStep(Number(s.dataset.step));
    });
    const mapTarget = (e) => (e.target instanceof Element ? e.target : e.target?.parentElement) || null;
    $("#momMap")?.addEventListener("click", (e) => {
      const el = mapTarget(e);
      if (!el) return;
      const filter = el.closest("[data-map-filter]");
      if (filter) { mapFilter = filter.dataset.mapFilter; renderMomentumMap(); return; }
      const dot = el.closest("[data-map-id]");
      if (dot) { mapSelected = mapSelected === dot.dataset.mapId ? null : dot.dataset.mapId; renderMomentumMap(); }
    });
    $("#momMap")?.addEventListener("change", (e) => {
      if (e.target.id === "momMapTrails") { mapTrails = e.target.checked; renderMomentumMap(); }
    });
    $("#momMap")?.addEventListener("pointerover", (e) => { const el = mapTarget(e); if (el) showMapTip(el.closest("[data-map-id]")); });
    $("#momMap")?.addEventListener("focusin", (e) => { const el = mapTarget(e); if (el) showMapTip(el.closest("[data-map-id]")); });
    const releaseMapTip = (e) => {
      const el = mapTarget(e);
      const dot = el?.closest?.("[data-map-id]");
      if (!dot || dot.contains(e.relatedTarget)) return;
      showMapTip(null);
    };
    $("#momMap")?.addEventListener("pointerout", releaseMapTip);
    $("#momMap")?.addEventListener("focusout", releaseMapTip);
    $("#momMap")?.addEventListener("keydown", (e) => {
      const el = mapTarget(e);
      const dot = el?.closest?.("[data-map-id]");
      if (dot && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); mapSelected = dot.dataset.mapId; renderMomentumMap(); }
    });
    $("#momApplyBtn")?.addEventListener("click", () => renderMomentum());
    const setMom = (perf, atr, rs) => {
      if ($("#momPerf")) $("#momPerf").value = perf;
      if ($("#momVol")) $("#momVol").value = atr;
      if ($("#momRs")) $("#momRs").value = rs;
    };
    $("#momPresetBtn")?.addEventListener("click", () => {
      setMom(10, 1.2, 70);
      clearExtras("mom");
      renderMomentum();
      toast("Momentum Video-Preset gesetzt");
    });
    $("#momLukeBtn")?.addEventListener("click", () => {
      setMom(0, 0, 0);
      clearExtras("mom");
      if ($("#momDv")) $("#momDv").value = 300;
      if ($("#momAvgVol")) $("#momAvgVol").value = 500000;
      renderMomentum();
      toast("Martin Leader: Umsatz über 300 Mio. $, Volumen über 500.000");
    });
    $("#momQullaBtn")?.addEventListener("click", () => {
      setMom(0, 0, 80);
      clearExtras("mom");
      if ($("#momAdr20")) $("#momAdr20").value = 4;
      if ($("#momDv")) $("#momDv").value = 3;
      if ($("#momStack")) $("#momStack").checked = true;
      renderMomentum();
      toast("Qullamaggie: ADR ab 4 %, Umsatz ab 3 Mio. $, EMA-Stapel, RS ab 80. ADR 4 % ist eine Näherung.");
    });
    $("#momLukPullbackBtn")?.addEventListener("click", () => {
      setMom(0, 0, 0);
      clearExtras("mom");
      if ($("#momAdr20")) $("#momAdr20").value = 5;
      if ($("#momDv")) $("#momDv").value = 300;
      if ($("#momAvgVol")) $("#momAvgVol").value = 500000;
      renderMomentum();
      toast("Martin Pullback: ADR ab 5 %, erster Rücksetzer. EMA9 steht auf der Detailseite.");
    });
    $("#momBaseBtn")?.addEventListener("click", () => {
      setMom(0, 0, 0);
      clearExtras("mom");
      renderMomentum();
      const rows = universeRows().filter((r) => r.tightBase && r.volumeDry);
      const tb = $("#momTable tbody");
      if (tb) tb.innerHTML = rows.slice(0, 40).map((r) => `<tr><td>${tickerLink(r.ticker)}</td><td>${fmtPrice(r.close)}</td><td>${strengthCell(r)}</td><td>${r.atrExt != null ? fmtPrice(r.atrExt, 1) : "—"}</td><td class="${pctClass(r.dist)}">${r.dist != null ? fmtPct(r.dist, 1) : "—"}</td><td class="muted">${esc(r.theme)}</td><td class="muted">enge Base</td><td>${r.adr == null ? "—" : fmtPct(r.adr, 1)}</td><td>${r.dv == null ? "—" : fmtPrice(r.dv, 0) + " Mio."}</td><td>${r.vol1w == null ? "—" : fmtPct(r.vol1w, 1)}</td><td class="muted">${esc(setupMarks(r))}</td></tr>`).join("") || `<tr><td colspan="11" class="muted">Keine enge Base mit austrocknendem Volumen.</td></tr>`;
      if ($("#momCount")) $("#momCount").textContent = `${rows.length} Titel mit enger Base und austrocknendem Volumen`;
      toast("Enge Base: 15-Tage-Spanne höchstens 12 %, Volumen der letzten 5 Tage höchstens 70 % der 20 Tage davor.");
    });
    $("#momEma9Btn")?.addEventListener("click", () => {
      setMom(0, 0, 60);
      clearExtras("mom");
      renderMomentum();
      const rows = universeRows().filter((r) => r.rs >= 60 && r.distEma9 != null && Math.abs(r.distEma9) <= 1.5 && r.aboveSma50 !== false);
      const tb = $("#momTable tbody");
      if (tb) tb.innerHTML = rows.slice(0, 40).map((r) => `<tr><td>${tickerLink(r.ticker)}</td><td>${fmtPrice(r.close)}</td><td>${strengthCell(r)}</td><td>${r.atrExt != null ? fmtPrice(r.atrExt, 1) : "—"}</td><td class="${pctClass(r.distEma9)}">${fmtPct(r.distEma9, 1)}</td><td class="muted">${esc(r.theme)}</td><td class="muted">EMA9</td><td>${r.adr == null ? "—" : fmtPct(r.adr, 1)}</td><td>${r.dv == null ? "—" : fmtPrice(r.dv, 0) + " Mio."}</td><td>${r.vol1w == null ? "—" : fmtPct(r.vol1w, 1)}</td><td class="muted">${esc(setupMarks(r))}</td></tr>`).join("") || `<tr><td colspan="11" class="muted">Kein Rücksetzer an die EMA9.</td></tr>`;
      if ($("#momCount")) $("#momCount").textContent = `${rows.length} Titel höchstens 1,5 % von der EMA9`;
      toast("EMA9-Rücksetzer: Abstand zur EMA9 höchstens 1,5 %, RS ab 60.");
    });
    $("#momQulla3mBtn")?.addEventListener("click", () => {
      setMom(0, 0, 90);
      clearExtras("mom");
      if ($("#momAdr20")) $("#momAdr20").value = 5;
      renderMomentum();
      toast("Qullamaggie 3M-Leader: RS ab 90, ADR ab 5 %");
    });
    $("#corrApplyBtn")?.addEventListener("click", () => renderCorrection());
    $("#qqEpOpen")?.addEventListener("click", () => {
      location.hash = "screener";
      setScrTab("episodic");
    });
    $("#corrPresetBtn")?.addEventListener("click", () => {
      if ($("#corrPerf")) $("#corrPerf").value = 10;
      if ($("#corrAdr")) $("#corrAdr").value = 1.5;
      if ($("#corrRs")) $("#corrRs").value = 60;
      clearExtras("corr");
      renderCorrection();
      toast("Korrektur Video-Preset gesetzt");
    });
    $("#qqScanOpen")?.addEventListener("click", () => {
      location.hash = "screener";
      setScrTab("momentum");
      $("#momQullaBtn")?.click();
    });
    $("#copyStrengthBtn")?.addEventListener("click", () => {
      let list = [];
      if (scrTab === "momentum") list = universeRows().filter((r) => passScreen(r, Number($("#momPerf")?.value ?? 10), Number($("#momRs")?.value ?? 70), Number($("#momVol")?.value ?? 1.2), screenExtras("mom"))).map((r) => r.ticker);
      else if (scrTab === "correction") list = universeRows().filter((r) => passScreen(r, Number($("#corrPerf")?.value ?? 10), Number($("#corrRs")?.value ?? 60), Number($("#corrAdr")?.value ?? 1.5), screenExtras("corr"))).map((r) => r.ticker);
      else if (scrTab === "episodic") list = ((DATA.episodic && DATA.episodic.recent) || []).map((r) => r.ticker);
      else list = (DATA.screener || []).map((r) => r.ticker);
      const t = list.join(", ");
      navigator.clipboard?.writeText(t).then(() => toast("Kopiert: " + t));
    });
    $("#copyTightBtn")?.addEventListener("click", () => {
      const t = DATA.screener.filter((r) => r.atrExt <= 5).map((r) => r.ticker).join(", ");
      navigator.clipboard?.writeText(t).then(() => toast("Kopiert: " + t));
    });

    $("#dirLong").addEventListener("click", () => { calcDir = "long"; $("#dirLong").classList.add("active"); $("#dirShort").classList.remove("active"); calcPosition(); });
    $("#dirShort").addEventListener("click", () => { calcDir = "short"; $("#dirShort").classList.add("active"); $("#dirLong").classList.remove("active"); calcPosition(); });
    $$("[data-ccy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        calcCcy = btn.dataset.ccy;
        $$("[data-ccy]").forEach((b) => b.classList.toggle("active", b === btn));
        calcPosition();
      });
    });
    $("#stopSingle").addEventListener("click", () => {
      twoStop = false; $("#stopSingle").classList.add("active"); $("#stopTwo").classList.remove("active");
      $("#stop2Row").style.display = "none"; calcPosition();
    });
    $("#stopTwo").addEventListener("click", () => {
      twoStop = true; $("#stopTwo").classList.add("active"); $("#stopSingle").classList.remove("active");
      $("#stop2Row").style.display = "grid"; calcPosition();
    });
    ["calcEntry","calcStop","calcStop2","calcStop1Pct","calcRisk","calcAccount","calcAdr"].forEach((id) => {
      $(`#${id}`)?.addEventListener("input", calcPosition);
    });
    $$("#calcProfiles [data-profile]").forEach((btn) => btn.addEventListener("click", () => {
      calcProfile = btn.dataset.profile;
      $$("#calcProfiles [data-profile]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      const pct = calcProfile === "qulla" ? "0.5" : calcProfile === "luk" ? "0.4" : null;
      if (pct && $("#calcRiskPct")) { $("#calcRiskPct").value = pct; $("#calcRiskPct").dispatchEvent(new Event("input", { bubbles: true })); }
      else calcPosition();
    }));
    ["exWin", "exAvgR", "exLoss", "exN"].forEach((id) => $(`#${id}`)?.addEventListener("input", playExpectancy));
    playExpectancy();

    $("#watchTable")?.addEventListener("click", (e) => {
      const b = e.target.closest(".watch-del"); if (!b) return;
      setWatchlist(getWatchlist().filter((x) => x !== b.dataset.sym)); renderWatchlist();
    });
    { // Risiko-% <-> Betrag
      const rp = $("#calcRiskPct"), rk = $("#calcRisk"), ac = $("#calcAccount");
      const sync = () => { const a = parseFloat(ac.value) || 0; rp.value = a ? +((parseFloat(rk.value) || 0) / a * 100).toFixed(2) : ""; };
      rp.addEventListener("input", () => { rk.value = +((parseFloat(ac.value) || 0) * (parseFloat(rp.value) || 0) / 100).toFixed(2); calcPosition(); });
      [rk, ac].forEach((el) => el.addEventListener("input", sync)); sync();
    }
    $("#calcTicker")?.addEventListener("input", calcPosition);
    // Watchlist
    const watchInput = $("#watchInput"), watchFeedback = $("#watchFeedback");
    const watchMessage = (text, invalid = false) => {
      watchFeedback.textContent = text;
      watchFeedback.classList.toggle("neg", invalid);
      watchInput.setAttribute("aria-invalid", String(invalid));
    };
    $("#watchAddBtn")?.addEventListener("click", () => {
      const t = watchInput.value.trim().toUpperCase();
      if (!/^[A-Z0-9.=^-]{1,12}$/.test(t)) {
        watchMessage("Gib ein gültiges Kürzel ein, z. B. AAPL oder BRK-B (max. 12 Zeichen).", true);
        return;
      }
      const list = getWatchlist();
      if (list.includes(t)) { watchMessage(t + " steht bereits auf der Watchlist."); return; }
      setWatchlist([...list, t]);
      watchInput.value = "";
      watchMessage(t + " hinzugefügt.");
      renderWatchlist();
      renderEarnRadar();
    });
    watchInput.addEventListener("input", () => watchMessage(""));
    watchInput.addEventListener("keydown", (e) => { if (e.key === "Enter") $("#watchAddBtn")?.click(); });
    $("#watchRefreshBtn")?.addEventListener("click", () => refreshSnapshot(watchFeedback));

    // Expectancy
    ["expWinrate","expAvgWin","expAvgLoss","expTrades"].forEach((id) => {
      $(`#${id}`)?.addEventListener("input", calcExpectancy);
    });

    // API key
    const keyInput = $("#finnhubKey");
    if (keyInput) keyInput.value = getFinnhubKey();
    const geminiInput = $("#geminiKey");
    if (geminiInput) geminiInput.value = getGeminiKey();
    const showKeys = () => { if ($("#apiStatus")) $("#apiStatus").textContent = apiStatusText(); };
    $("#saveKeyBtn")?.addEventListener("click", () => {
      const k = ($("#finnhubKey")?.value || "").trim();
      try { if (k) localStorage.setItem("pulse_finnhub", k); else localStorage.removeItem("pulse_finnhub"); } catch (_) {}
      showKeys();
      loadMarketData();
    });
    $("#clearKeyBtn")?.addEventListener("click", () => {
      try { localStorage.removeItem("pulse_finnhub"); } catch (_) {}
      if ($("#finnhubKey")) $("#finnhubKey").value = "";
      showKeys();
    });
    $("#saveGeminiBtn")?.addEventListener("click", () => {
      const k = ($("#geminiKey")?.value || "").trim();
      if (k && !/^[A-Za-z0-9._-]{20,200}$/.test(k)) { toast("Der Gemini-Key sieht ungültig aus."); return; }
      try { if (k) localStorage.setItem("pulse_gemini", k); else localStorage.removeItem("pulse_gemini"); } catch (_) {}
      showKeys();
    });
    $("#clearGeminiBtn")?.addEventListener("click", () => {
      try { localStorage.removeItem("pulse_gemini"); } catch (_) {}
      if ($("#geminiKey")) $("#geminiKey").value = "";
      showKeys();
    });
    $("#refreshAllBtn")?.addEventListener("click", () => refreshSnapshot($("#refreshFeedback")));

    // Playbooks (ML / QQ / GCR): Checkliste + TradingView-Chart + Custom-Symbol
    [{ p: "ml", chart: "mlTvChart", fix: (x) => x }, { p: "qq", chart: "qqTvChart", fix: (x) => x },
     { p: "gcr", chart: "gcrTvChart", fix: (x) => (x.includes(":") ? x : "BINANCE:" + x + (x.endsWith("USDT") ? "" : "USDT")) }].forEach(({ p, chart, fix }) => {
      const bs = $$("." + p + "-check"), stEl = $("#" + p + "CheckStatus"); let st = {};
      try { st = JSON.parse(localStorage.getItem("pulse_chk_" + p) || "{}"); } catch (_) {}
      const upd = () => { const n = bs.filter((b) => b.checked).length; if (stEl) stEl.textContent = n + " / " + bs.length + " abgehakt" + (n < bs.length ? " · noch offen" : " · vollständig"); };
      bs.forEach((b, k) => { b.checked = !!st[k]; b.addEventListener("change", () => { try { localStorage.setItem("pulse_chk_" + p, JSON.stringify(Object.fromEntries(bs.map((x, m) => [m, x.checked])))); } catch (_) {} upd(); }); });
      upd();
      if (stEl && bs.length) { const rb = document.createElement("button"); rb.className = "btn"; rb.textContent = "Zurücksetzen"; rb.style.marginLeft = "10px"; rb.addEventListener("click", () => { bs.forEach((b) => (b.checked = false)); bs[0].dispatchEvent(new Event("change")); }); stEl.after(rb); }
      const btns = $$("#" + p + "ChartSyms .btn");
      const select = (btn) => btns.forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", String(b === btn)); });
      select(btns.find((b) => b.classList.contains("active")));
      btns.forEach((btn) => btn.addEventListener("click", () => { select(btn); loadTradingViewInto(chart, btn.dataset.sym); }));
      const go = () => { const v = ($("#" + p + "CustomSym")?.value || "").trim().toUpperCase(); if (!v) return; select(null); loadTradingViewInto(chart, fix(v)); };
      $("#" + p + "CustomSymBtn")?.addEventListener("click", go);
      $("#" + p + "CustomSym")?.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    });
  }

  // ── TradingView iframe, ohne Fremdskript im Elterndokument ─
  function loadTradingViewInto(containerId, symbol) {
    const host = document.getElementById(containerId);
    if (!host) return;
    const sym = String(symbol || "NASDAQ:QQQ").trim();
    const q = new URLSearchParams({
      symbol: sym, interval: "D", theme: "dark", style: "1", locale: "de",
      timezone: "America/New_York", hide_side_toolbar: "1", allow_symbol_change: "1", withdateranges: "1"
    });
    host.replaceChildren();
    const frame = document.createElement("iframe");
    frame.title = "TradingView " + sym;
    frame.src = "https://s.tradingview.com/widgetembed/?" + q.toString();
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.cssText = "width:100%;height:100%;border:0;";
    frame.loading = "lazy";
    host.appendChild(frame);
  }
  function loadTradingView(symbol) { loadTradingViewInto("mlTvChart", symbol); }

  // ── Journal ────────────────────────────────────────────────
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (id) => { const v = $("#" + id).value; return v === "" ? null : parseFloat(v); };
  const rTxt = (v) => (v > 0 ? "+" : "") + v.toFixed(2).replace(".", ",") + "R";
  function safeId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  function jLoad() {
    try {
      const a = JSON.parse(localStorage.getItem("pulse_journal") || "[]");
      if (!Array.isArray(a)) return [];
      return a.filter((t) => t && safeId(t.id) && Number.isFinite(t.entry) && Number.isFinite(t.stop) && (t.dir === 1 || t.dir === -1) && /^[A-Za-z0-9.=^-]{1,12}$/.test(String(t.ticker))).map((t) => ({ ...t, id: safeId(t.id) }));
    } catch { return []; }
  }
  function jSave(a) { try { localStorage.setItem("pulse_journal", JSON.stringify(a)); } catch (_) { toast("Speichern nicht möglich (Speicher voll?)"); } }
  const jR = (t) => {
    if (!Number.isFinite(t.exit) || t.entry === t.stop) return null;
    const risk = Math.abs(t.entry - t.stop);
    const qty = t.qty > 0 ? t.qty : 1;
    let pnl = 0, left = qty;
    if (t.partialQty > 0 && Number.isFinite(t.partialPx)) {
      const part = Math.min(t.partialQty, qty);
      pnl += t.dir * (t.partialPx - t.entry) * part;
      left -= part;
    }
    pnl += t.dir * (t.exit - t.entry) * left;
    if (Number.isFinite(t.fees)) pnl -= t.fees;
    return pnl / (risk * qty);
  };
  function download(text, name, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  function renderJournal() {
    const all = jLoad().sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id), rs = all.map(jR).filter((r) => r != null);
    const sum = (a) => a.reduce((x, y) => x + y, 0), w = rs.filter((r) => r > 0), l = rs.filter((r) => r <= 0);
    const wr = rs.length ? w.length / rs.length : 0, aw = w.length ? sum(w) / w.length : 0, al = l.length ? -sum(l) / l.length : 0, set = (id, v) => ($("#" + id).textContent = v);
    const exp = wr * aw - (1 - wr) * al;
    set("jnTrades", `${rs.length}` + (all.length > rs.length ? ` (+${all.length - rs.length} offen)` : "")); set("jnWin", rs.length ? Math.round(wr * 100) + " %" : "—");
    set("jnAvg", rs.length ? `${aw.toFixed(2).replace(".", ",")}R / ${al.toFixed(2).replace(".", ",")}R` : "—"); set("jnExp", rs.length ? rTxt(exp) : "—");
    set("jnPF", sum(l) < 0 ? (sum(w) / -sum(l)).toFixed(2).replace(".", ",") : "—"); set("jnTotal", rs.length ? rTxt(sum(rs)) : "—");
    { const open = all.filter((t) => !Number.isFinite(t.exit) && t.qty > 0), risk = open.reduce((a, t) => a + Math.abs(t.entry - t.stop) * t.qty, 0), acct = parseFloat($("#calcAccount")?.value) || 0;
      set("jnHeat", open.length ? `${Math.round(risk).toLocaleString("de-DE")} ${sym()} bis Stop` + (acct ? ` (${(risk / acct * 100).toFixed(2).replace(".", ",")} % vom Konto)` : "") : "—"); }
    { const lk = {}; if (MARTIN) ["leader", "potent", "premarket"].forEach((k) => (MARTIN[k] || []).forEach((r) => { if (r.theme) lk[r.ticker] = r.theme; })); (DATA.opportunities || []).forEach((r) => { if (r.narrative) lk[r.ticker] = r.narrative; });
      const g = {}; all.filter((t) => !Number.isFinite(t.exit)).forEach((t) => { const k = lk[t.ticker]; if (k) (g[k] = g[k] || []).push(t.ticker); });
      const m = Object.entries(g).filter(([, v]) => v.length >= 2);
      $("#jnTheme").textContent = m.length ? "Gleiches Thema bei offenen Positionen: " + m.map(([k, v]) => `${k} (${v.join(", ")})`).join("; ") + " – korreliertes Risiko." : ""; }
    { const w = all.filter((t) => !Number.isFinite(t.exit)).map((t) => ({ t: t.ticker, e: earnInfo(t.ticker) })).filter((x) => x.e && x.e.days <= 7);
      $("#jnEarn").textContent = w.length ? "Earnings bei offenen Trades: " + w.map((x) => `${x.t} (${x.e.days === 0 ? "heute" : "in " + x.e.days + " T."})`).join(", ") : ""; }
    $("#jnToExp").dataset.v = JSON.stringify({ wr: wr * 100, aw, al });
      $("#jnTable tbody").innerHTML = all.length ? all.map((t) => { const r = jR(t); const id = safeId(t.id); return `<tr><td>${esc(t.date)}</td><td><strong>${esc(t.ticker)}</strong></td><td>${t.dir === 1 ? "L" : "S"}</td><td class="muted">${esc(t.setup)}</td><td>${fmtPrice(t.entry)}</td><td>${fmtPrice(t.stop)}</td><td>${Number.isFinite(t.exit) ? fmtPrice(t.exit) : '<button class="btn" data-act="close" data-id="' + id + '" style="padding:2px 8px">schließen</button>'}</td><td>${esc(t.exitDate || "—")}</td><td class="${r == null ? "muted" : pctClass(r)}">${r == null ? "offen" : rTxt(r)}</td><td class="muted">${esc(t.note)}</td><td><button class="btn" data-act="edit" data-id="${id}" style="padding:2px 8px" aria-label="Trade bearbeiten">✎</button> <button class="btn" data-act="del" data-id="${id}" style="padding:2px 8px" aria-label="Trade löschen">✕</button></td></tr>`; }).join("") : '<tr><td colspan="11" class="muted">Noch keine Trades.</td></tr>';
    const ch = [...all].reverse().map(jR).filter((r) => r != null); let cum = 0; const eq = [0, ...ch.map((r) => (cum += r))];
    paintCanvas($("#jnChart"), 150, (ctx, w, h) => {
      if (eq.length < 2) { ctx.fillStyle = "#8a8a99"; ctx.font = "12px sans-serif"; ctx.fillText("Noch keine geschlossenen Trades.", 12, 28); return; }
      const range = paddedRange(eq, true);
      const rLabel = (value) => fmtAxis(value) + " R";
      const box = plotBox(w, h, gutterFor(ctx, range.min, range.max, rLabel));
      const ticks = [0, Math.round((eq.length - 1) / 2), eq.length - 1].filter((at, i, allAt) => allAt.indexOf(at) === i).map((at) => ({ t: at / (eq.length - 1), label: String(at) }));
      const yOf = drawAxes(ctx, box, range.min, range.max, ticks, rLabel);
      const xs = eq.map((_, i) => box.left + i / (eq.length - 1) * box.iw);
      strokeSeries(ctx, xs, eq.map((v) => yOf(v)), "#6ee7b7", 1.5);
    });
  }
  const SETUPS = ["Breakout", "Episodic Pivot", "Parabolic Short", "Pullback", "Contrarian", "Sonstiges"];
  function sanitizeTrade(o) {
    const dir = /^(long|1|\+1)$/i.test(String(o.dir).trim()) ? 1 : /^(short|-1)$/i.test(String(o.dir).trim()) ? -1 : 0;
    const n = (v) => (v === "" || v == null ? null : Number(String(v).replace(",", ".")));
    const t = { date: String(o.date || ""), ticker: String(o.ticker || "").toUpperCase(), dir, setup: SETUPS.includes(o.setup) ? o.setup : "Sonstiges", entry: n(o.entry), stop: n(o.stop), exit: n(o.exit), qty: n(o.qty), note: String(o.note || "").replace(/^'/, "").replace(/[<>`]/g, "").slice(0, 140) };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !/^[A-Z0-9.=^-]{1,12}$/.test(t.ticker) || !dir) return null;
    if (!(t.entry > 0) || !(t.stop > 0) || (dir === 1 ? t.stop >= t.entry : t.stop <= t.entry)) return null;
    if (t.exit != null && !(t.exit > 0)) return null;
    if (t.qty != null && !(t.qty > 0)) return null;
    if (t.exit == null) delete t.exit; if (t.qty == null) delete t.qty;
    t.exitDate = /^\d{4}-\d{2}-\d{2}$/.test(String(o.exitDate || "")) ? o.exitDate : "";
    t.fees = n(o.fees); t.partialQty = n(o.partialQty); t.partialPx = n(o.partialPx);
    if (!t.exitDate) delete t.exitDate;
    if (t.fees == null || t.fees < 0) delete t.fees;
    if (!(t.partialQty > 0)) delete t.partialQty;
    if (!(t.partialPx > 0)) delete t.partialPx;
    return t;
  }
  function parseCsv(text) {
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
      else f += c;
    }
    row.push(f); if (row.some((x) => x !== "")) rows.push(row); return rows;
  }
  function importJournalCsv(text) {
    if (text.length > 1e6) return { ok: 0, bad: 1, msg: "Datei zu groß" };
    const rows = parseCsv(text), head = (rows.shift() || []).map((x) => x.trim().toLowerCase()), map = { datum: "date", ticker: "ticker", richtung: "dir", setup: "setup", entry: "entry", stop: "stop", exit: "exit", "stück": "qty", notiz: "note", ausstieg: "exitDate", "gebühren": "fees", "teilstück": "partialQty", teilkurs: "partialPx" };
    if (!head.includes("ticker") || !head.includes("entry")) return { ok: 0, bad: rows.length || 1, msg: "Kopfzeile nicht erkannt" };
    const cur = jLoad(), key = (t) => [t.date, t.ticker, t.entry, t.stop].join("|"), seen = new Set(cur.map(key)); let ok = 0, bad = 0; const add = [];
    rows.slice(0, 2000).forEach((r, i) => {
      const o = {}; head.forEach((hd, k) => { if (map[hd]) o[map[hd]] = r[k]; });
      const t = sanitizeTrade(o); if (!t || seen.has(key(t))) { bad++; return; }
      seen.add(key(t)); add.push({ ...t, id: Date.now() + i }); ok++;
    });
    if (add.length) jSave([...cur, ...add]);
    return { ok, bad, msg: "" };
  }
  let jEdit = null;
  function jEditStart(t) {
    jEdit = t.id; $("#jnDate").value = t.date; $("#jnTicker").value = t.ticker; $("#jnDir").value = String(t.dir); $("#jnSetup").value = t.setup;
    $("#jnEntry").value = t.entry; $("#jnStop").value = t.stop; $("#jnExit").value = Number.isFinite(t.exit) ? t.exit : ""; $("#jnQty").value = Number.isFinite(t.qty) ? t.qty : ""; $("#jnNote").value = t.note || "";
    if ($("#jnExitDate")) $("#jnExitDate").value = t.exitDate || "";
    if ($("#jnFees")) $("#jnFees").value = Number.isFinite(t.fees) ? t.fees : "";
    if ($("#jnPartialQty")) $("#jnPartialQty").value = Number.isFinite(t.partialQty) ? t.partialQty : "";
    if ($("#jnPartialPx")) $("#jnPartialPx").value = Number.isFinite(t.partialPx) ? t.partialPx : "";
    $("#jnSave").textContent = "Aktualisieren"; $("#jnCancel").hidden = false; $("#jnMsg").textContent = "";
  }
  function jEditEnd() { jEdit = null; $("#jnSave").textContent = "Speichern"; $("#jnCancel").hidden = true; ["jnTicker", "jnEntry", "jnStop", "jnExit", "jnQty", "jnNote", "jnExitDate", "jnFees", "jnPartialQty", "jnPartialPx"].forEach((id) => { if ($("#" + id)) $("#" + id).value = ""; }); }
  function initJournal() {
    $("#jnDate").value = new Date().toLocaleDateString("en-CA");
    $("#jnCancel").addEventListener("click", jEditEnd);
    $("#jnCsvImp").addEventListener("click", () => $("#jnCsvFile").click());
    $("#jnCsvFile").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return; const r = importJournalCsv(await f.text()); e.target.value = "";
      toast(r.msg || `${r.ok} Trades importiert, ${r.bad} abgelehnt/Duplikate`); renderJournal();
    });
    $("#jnSave").addEventListener("click", () => {
      const t = { id: Date.now(), date: $("#jnDate").value, ticker: $("#jnTicker").value.trim().toUpperCase(), dir: parseInt($("#jnDir").value, 10), setup: $("#jnSetup").value, entry: num("jnEntry"), stop: num("jnStop"), exit: num("jnExit"), qty: num("jnQty"), note: $("#jnNote").value.trim(), exitDate: $("#jnExitDate")?.value || "", fees: num("jnFees"), partialQty: num("jnPartialQty"), partialPx: num("jnPartialPx") };
      const msg = !/^[A-Z0-9.=^-]{1,12}$/.test(t.ticker) ? "Ticker ungültig." : !t.date ? "Datum fehlt." : t.entry == null || t.stop == null ? "Entry und Stop sind Pflicht." : (t.dir === 1 ? t.stop >= t.entry : t.stop <= t.entry) ? "Stop liegt auf der falschen Seite." : "";
      $("#jnMsg").textContent = msg; if (msg) return;
      if (t.exit == null) delete t.exit; if (t.qty == null) delete t.qty;
      if (!t.exitDate) delete t.exitDate; if (t.fees == null) delete t.fees; if (t.partialQty == null) delete t.partialQty; if (t.partialPx == null) delete t.partialPx;
      jSave(jEdit ? jLoad().map((x) => (x.id === jEdit ? { ...t, id: jEdit } : x)) : [...jLoad(), t]); jEditEnd(); renderJournal();
    });
    $("#jnFromCalc").addEventListener("click", () => {
      if ($("#calcTicker").value) $("#jnTicker").value = $("#calcTicker").value.toUpperCase(); $("#jnEntry").value = $("#calcEntry").value; $("#jnStop").value = $("#calcStop").value; $("#jnDir").value = calcDir === "long" ? "1" : "-1";
      const q = parseInt($("#calcShares").textContent.replace(/\./g, ""), 10); if (q > 0) $("#jnQty").value = q;
    });
    $("#jnTable").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]"); if (!b) return; const id = +b.dataset.id; let a = jLoad();
      if (b.dataset.act === "edit") { const t = a.find((x) => x.id === id); if (t) jEditStart(t); return; }
      if (b.dataset.act === "del") { if (!confirm("Trade löschen?")) return; a = a.filter((t) => t.id !== id); }
      else { const v = parseFloat((prompt("Exit-Kurs:") || "").replace(",", ".")); if (!Number.isFinite(v)) return; const day = new Date().toLocaleDateString("en-CA"); a = a.map((t) => (t.id === id ? { ...t, exit: v, exitDate: t.exitDate || day } : t)); }
      jSave(a); renderJournal();
    });
    $("#jnToExp").addEventListener("click", (e) => {
      let v; try { v = JSON.parse(e.target.dataset.v || "null"); } catch { v = null; } if (!v || !v.aw) { toast("Noch keine geschlossenen Trades"); return; }
      [["expWinrate", v.wr.toFixed(0)], ["expAvgWin", v.aw.toFixed(2)], ["expAvgLoss", v.al.toFixed(2)]].forEach(([id, x]) => { $("#" + id).value = x; });
      calcExpectancy(); toast("Werte übernommen");
    });
    $("#jnCsv").addEventListener("click", () => {
      const q = (v) => {
        const raw = String(v ?? "");
        const safe = /^-?\d+(\.\d+)?$/.test(raw) ? raw : raw.replace(/^[=+\-@\t\r]/, "'$&");
        return '"' + safe.replace(/"/g, '""') + '"';
      };
      const rows = jLoad().map((t) => [t.date, t.ticker, t.dir === 1 ? "Long" : "Short", t.setup, t.entry, t.stop, t.exit, t.qty, jR(t) == null ? "" : jR(t).toFixed(2), t.note, t.exitDate || "", t.fees ?? "", t.partialQty ?? "", t.partialPx ?? ""].map(q).join(","));
      download(["Datum,Ticker,Richtung,Setup,Entry,Stop,Exit,Stück,R,Notiz,Ausstieg,Gebühren,TeilStück,TeilKurs", ...rows].join("\n"), "pulse-journal.csv", "text/csv");
    });
    window.addEventListener("resize", renderJournal); renderJournal();
  }
  function journalRows(v) {
    if (typeof v !== "string" || v.length > 2e5) return null;
    let rows;
    try { rows = JSON.parse(v); } catch { return null; }
    if (!Array.isArray(rows)) return null;
    const kept = [];
    let dropped = 0;
    for (const row of rows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) { dropped++; continue; }
      const trade = sanitizeTrade(row);
      const id = safeId(row.id);
      if (!trade || !id) { dropped++; continue; }
      kept.push({ ...trade, id });
    }
    return { rows: kept, dropped };
  }
  function okImport(k, v) {
    if (v.length > 2e5) return false;
    try {
      if (k === "pulse_finnhub") return /^[A-Za-z0-9]{10,64}$/.test(v);
      if (k === "pulse_gemini") return /^[A-Za-z0-9._-]{20,200}$/.test(v);
      const j = JSON.parse(v);
      if (k === "pulse_journal") { const parsed = journalRows(v); return !!parsed && parsed.rows.length > 0; }
      if (k === "pulse_watch") return Array.isArray(j) && j.every((x) => /^[A-Z0-9.=^-]{1,12}$/.test(x));
      if (k === "pulse_calc" || k.startsWith("pulse_chk_")) return !!j && typeof j === "object" && !Array.isArray(j);
    } catch (_) {}
    return false;
  }
  function initSettings() {
    $("#expBtn").addEventListener("click", () => {
      const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const secret = k === "pulse_finnhub" || k === "pulse_gemini"; if (k.startsWith("pulse_") && (!secret || $("#expKey").checked)) o[k] = localStorage.getItem(k); }
      download(JSON.stringify({ pulse: 1, data: o }, null, 2), "pulse-settings.json", "application/json");
    });
    $("#impBtn").addEventListener("click", () => $("#impFile").click());
    $("#impFile").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()); if (j.pulse !== 1) throw new Error("fmt"); let n = 0;
        let bad = 0;
        for (const [k, v] of Object.entries(j.data || {})) {
          if (!/^pulse_[a-z_]+$/.test(k) || typeof v !== "string") { bad++; continue; }
          if (k === "pulse_journal") {
            const parsed = journalRows(v);
            if (!parsed || !parsed.rows.length) { bad++; continue; }
            localStorage.setItem(k, JSON.stringify(parsed.rows));
            n++;
            bad += parsed.dropped;
            continue;
          }
          if (okImport(k, v)) { localStorage.setItem(k, v); n++; }
          else bad++;
        }
        toast(n + " Einträge importiert" + (bad ? ", " + bad + " abgelehnt" : "")); setTimeout(() => { try { location.reload(); } catch (_) {} }, 800);
      } catch (err) { toast(err && (err.name === "QuotaExceededError" || err.code === 22) ? "Speichern nicht möglich (Speicher voll)." : "Ungültige Datei"); }
    });
  }
let MARTIN = null, mTab = "leader", mSort = null, mTheme = null, mChip = "";
  // Konfigurierbare Schwellen für Setup-Tags und Rotation (Texte in analyze() nennen die Standardwerte)
  const TH = { nearHigh: 3, pullbackPct: 2, extPct: 12, extAtr: 6, rotation: 2 };
  const med = (a) => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const lst = (a, n = 7) => (a.length ? a.slice(0, n).map(esc).join(", ") + (a.length > n ? " u. a." : "") : "keine");
  function tagsOf(r) {
    const t = [];
    { const e = earnInfo(r.ticker); if (e && e.days <= 7) t.push("Earnings " + (e.days === 0 ? "heute" : "in " + e.days + " T.")); }
    if (r.distHigh != null && r.distHigh >= -TH.nearHigh) t.push("Nahe 52W-Hoch");
    if (r.distEma21 != null && Math.abs(r.distEma21) <= TH.pullbackPct && (r.distEma50 == null || r.distEma50 > 0)) t.push("EMA21-Pullback");
    if (Number(r.vol1w) >= 3.5 && r.distEma21 != null && Math.abs(r.distEma21) <= TH.pullbackPct) t.push("Pullback + bewegt sich");
    if (r.distEma21 >= TH.extPct || r.atrExt >= TH.extAtr) t.push("Extended");
    if (r.premkt != null && Math.abs(r.premkt) >= 3) t.push(r.premkt > 0 ? "Gap ↑" : "Gap ↓");
    return t;
  }
  function analyze(tab, rows) {
    if (!rows.length) return "";
    const sets = (k) => new Set((MARTIN[k] || []).map((r) => r.ticker)), lead = sets("leader"), pot = sets("potent");
    const T = (f) => rows.filter(f).map((r) => r.ticker), has = (tg) => (r) => tagsOf(r).includes(tg);
    const pull = T(has("EMA21-Pullback")), hi = T(has("Nahe 52W-Hoch")), ext = T(has("Extended"));
    const th = {}; rows.forEach((r) => (th[r.theme] = (th[r.theme] || 0) + 1)); const tt = Object.entries(th).sort((a, b) => b[1] - a[1]);
    const m1 = med(rows.map((r) => r.perf1m)), vw = med(rows.map((r) => r.vol1w)), dv = med(rows.map((r) => r.dv)), n = rows.length, L = [];
    const top = (k, d, c = 3) => [...rows].filter((r) => r[k] != null).sort((a, b) => d * (b[k] - a[k])).slice(0, c).map((r) => `${esc(r.ticker)} (${fmtPct(r[k])})`).join(", ");
    const head = `<b>Überblick:</b> ${n} Titel, Median 1M ${fmtPct(m1)}, Median Wochenvolatilität ${fmtPrice(vw, 1)} %, Median Tagesumsatz ${Number(dv).toLocaleString("de-DE")} Mio $.`;
    if (tab === "leader") {
      L.push(head, `<b>Sektoren:</b> ${tt.length} Themen vertreten, angeführt von ${esc(tt[0][0])} (${tt[0][1]} von ${n}). ` + (Math.max(0, ...Object.values(MARTIN.themeCount || {})) >= 3 ? "Ein Thema taucht ≥ 3× in den Top 10 auf – nach seiner Lesart ein starker Sektor." : "Kein Thema taucht ≥ 3× in den Top 10 auf – die Führung ist breit gestreut."),
        `<b>Stärkste 1M:</b> ${top("perf1m", 1)}. <b>Relative Stärke (RS-Rang im Universum) ≥ 90:</b> ${lst(T((r) => r.rs >= 90))}.`,
        `<b>Nahe 52W-Hoch (≤ 3 %):</b> ${lst(hi)}.`, `<b>Pullback-Zone (±2 % um EMA21, über EMA50):</b> ${lst(pull)} – dort auf schnelle Reaktion am Support achten.`,
        `<b>Pullback + bewegt sich (Spanne ≥ 3,5 % und nah an EMA21):</b> ${lst(T((r) => tagsOf(r).includes("Pullback + bewegt sich")))}.`,
        `<b>Extended (≥ 12 % über EMA21 oder ATR-Ext. ≥ 6):</b> ${lst(ext)} – Rücksetzer-Risiko; für Pullback-Ansatz eher abwarten.`);
    } else if (tab === "potent") {
      L.push(head, `<b>Überschneidung mit Leader:</b> ${lst(T((r) => lead.has(r.ticker)))} – Stärke und Beweglichkeit zugleich.`,
        `<b>Höchste Wochenvolatilität:</b> ${top("vol1w", 1)} – größte Chance, aber auch größte Streuung; Stopabstand und Größe daran anpassen.`,
        `<b>Pullback-Zone:</b> ${lst(pull)}. <b>Extended:</b> ${lst(ext)}.`,
        `<b>Pullback + bewegt sich:</b> ${lst(T((r) => tagsOf(r).includes("Pullback + bewegt sich")))}.`,
        `<b>Sektoren:</b> ${tt.slice(0, 3).map(([k, v]) => esc(k) + " ×" + v).join(", ")}.`);
    } else if (tab === "premarket") {
      const up = rows.filter((r) => r.premkt > 0).length, am = med(rows.map((r) => Math.abs(r.premkt)));
      L.push(head, `<b>Richtung:</b> ${up} Titel im Plus, ${n - up} im Minus; Median der Bewegung ${fmtPrice(am, 1)} %. ` + (up >= 0.7 * n ? "Deutlich bullische Vorbörse." : up <= 0.3 * n ? "Deutlich bärische Vorbörse." : "Gemischte Vorbörse."),
        `<b>Größte Gap-ups:</b> ${top("premkt", 1)}. <b>Größte Gap-downs:</b> ${top("premkt", -1)}.`,
        `<b>Sektor-Bewegung:</b> ${tt.filter(([, v]) => v >= 2).map(([k, v]) => esc(k) + " ×" + v).join(", ") || "kein Thema mit ≥ 2 Gaps"}.`,
        `<b>Auch in Leader/Potent:</b> ${lst(T((r) => lead.has(r.ticker) || pot.has(r.ticker)))} – Watchlist-Kandidaten mit Katalysator.`,
        `<b>Vorsicht:</b> Vorbörsen-Liquidität ist dünn; Gap-ups in extended Titeln (${lst(T((r) => r.premkt > 0 && tagsOf(r).includes("Extended")))}) bergen Rückschlagsrisiko. Nach starkem Gap-down nicht hinterherjagen.`);
    } else if (tab === "etfs") {
      const g = (t) => rows.find((r) => r.ticker === t), ave = (a) => { const v = a.filter(Boolean).map((r) => r.perf1m).filter(Number.isFinite); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
      const sec = rows.filter((r) => r.theme === "Sektor"), off = ave(["XLK", "XLY", "XLC", "SMH"].map(g)), def = ave(["XLP", "XLU", "XLV", "XLRE"].map(g)), iw = g("IWM");
      L.push(`<b>Index-Trend:</b> ` + ["SPY", "QQQ", "IWM", "DIA"].map(g).filter(Boolean).map((r) => `${esc(r.ticker)} ${r.distEma21 >= 0 ? "über" : "unter"} EMA21 (${fmtPct(r.distEma21, 1)})`).join(", ") + ".",
        `<b>Sektoren-Führung (1M):</b> ${top("perf1m", 1).split(", ").length ? [...sec].sort((a, b) => b.perf1m - a.perf1m).slice(0, 3).map((r) => `${esc(r.ticker)} ${esc(r.name)} (${fmtPct(r.perf1m)})`).join(", ") : "—"}. <b>Schwächste:</b> ${[...sec].sort((a, b) => a.perf1m - b.perf1m).slice(0, 3).map((r) => `${esc(r.ticker)} (${fmtPct(r.perf1m)})`).join(", ")}.`,
        `<b>Rotation:</b> Offensiv (Tech, Zykl. Konsum, Kommunikation, Halbleiter) Ø ${fmtPct(off)} gegen defensiv (Basiskonsum, Versorger, Gesundheit, Immobilien) Ø ${fmtPct(def)} – ` + (off != null && def != null ? (off - def > TH.rotation ? "Risk-on-Rotation." : off - def < -TH.rotation ? "defensive Rotation, Vorsicht bei Wachstumstiteln." : "keine klare Rotation.") : "unklar."),
        `<b>Breite:</b> ${sec.filter((r) => r.distEma50 >= 0).length} von ${sec.length} Sektoren über EMA50.` + (iw && g("SPY") ? ` Small Caps (IWM) relativ zu SPY: ${fmtPct(iw.rel)} (1M).` : ""));
    } else {
      const a21 = rows.filter((r) => r.distEma21 >= 0).length, a50 = rows.filter((r) => r.distEma50 >= 0).length;
      L.push(head, `<b>Trend-Breite der Mega Caps:</b> ${a21}/${n} über EMA21, ${a50}/${n} über EMA50. ` + (a50 >= 8 ? "Breite Stärke stützt die Indizes." : a50 <= 4 ? "Schwäche bei den Schwergewichten belastet Indizes (QQQ/SPY)." : "Gemischtes Bild."),
        `<b>Stärkste 1M:</b> ${top("perf1m", 1)}. <b>Schwächste 1M:</b> ${top("perf1m", -1)}.`, `<b>Unter EMA50:</b> ${lst(T((r) => r.distEma50 < 0))}. <b>Nahe 52W-Hoch:</b> ${lst(hi)}.`,
        `<b>Auch in Leader/Potent:</b> ${lst(T((r) => lead.has(r.ticker) || pot.has(r.ticker)))}.`);
    }
    if (EARN && tab !== "etfs") L.push(`<b>Earnings ≤ 7 Tage:</b> ${lst(T((r) => { const e = earnInfo(r.ticker); return e && e.days <= 7; }))} – Gap-Risiko über den Stop hinaus.`);
    L.push("<b>Einordnung:</b> mechanische Auswertung der Filterliste, keine Empfehlung. Vor jedem Trade Marktkontext, Stop-Struktur und Größe prüfen (Checkliste unten).");
    return `<div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:12px"><h4 style="margin:0 0 8px">Analyse</h4><ul class="change-list" style="margin:0">${L.map((x) => `<li><span class="tag">•</span><span>${x}</span></li>`).join("")}</ul></div>`;
  }
  function renderMartin() {
    const box = $("#mlBoard"); if (!box) return;
    $$("#mlBoardTabs .btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === mTab));
    if (!MARTIN) { box.innerHTML = '<p class="hint">' + ({ missing: "Keine data.json gefunden – Datei ins Repo-Root legen.", demo: "Platzhalter-data.json – die Action „update-data“ ist noch nicht gelaufen.", live: "Diese data.json enthält keine Board-Daten (älterer Stand) – Action neu starten." }[DATASTATE]) + "</p>"; $("#mlBoardMeta").textContent = ""; return; }
    const all = MARTIN[mTab] || [], pm = mTab === "premarket"; let rows = mTheme ? all.filter((r) => r.theme === mTheme) : [...all];
    const leadSet = new Set((MARTIN.leader || []).map((r) => r.ticker)), potSet = new Set((MARTIN.potent || []).map((r) => r.ticker));
    if (mChip === "pull") rows = rows.filter((r) => tagsOf(r).includes("EMA21-Pullback"));
    else if (mChip === "noext") rows = rows.filter((r) => !tagsOf(r).includes("Extended"));
    else if (mChip === "both") rows = rows.filter((r) => leadSet.has(r.ticker) && potSet.has(r.ticker));
    if (mSort) rows.sort((a, b) => mSort.d * (mSort.k === "ticker" || mSort.k === "theme" ? String(a[mSort.k]).localeCompare(b[mSort.k]) : (a[mSort.k] ?? -1e9) - (b[mSort.k] ?? -1e9)));
    const hits = {}; ["leader", "potent", "premarket"].forEach((k) => (MARTIN[k] || []).forEach((r) => (hits[r.ticker] = (hits[r.ticker] || []).concat({ leader: "Leader", potent: "Potent", premarket: "Pre-Market" }[k]))));
    const multi = Object.entries(hits).filter(([, v]) => v.length >= 2).map(([t, v]) => `<span class="badge live" style="margin:0 6px 6px 0">${esc(t)} · ${v.join("+")}</span>`).join("");
    const th = {}; all.forEach((r) => (th[r.theme] = (th[r.theme] || 0) + 1));
    const chips = Object.entries(th).sort((a, b) => b[1] - a[1]).map(([t, c]) => `<span class="badge ${mTheme === t ? "live" : "offline"}" data-th="${esc(t)}" style="margin:0 6px 6px 0;cursor:pointer">${esc(t)} ×${c}</span>`).join("");
    const cols = [["ticker", "Ticker"], ["theme", "Thema"], ["close", "Kurs"], ...(pm ? [["premkt", "Pre-Mkt %"]] : []), ["perf1w", "1W %"], ["perf1m", "1M %"], ...(mTab === "etfs" ? [["rel", "vs SPY 1M"]] : []), ["rs", "RS-Rang"], ["distHigh", "vs 52W-Hoch"], ["distEma21", "Δ EMA21"], ["vol1w", "Vol. 1W %"], ["dv", "Mio $/Tag"]];
    const pc = (v) => `<td class="${pctClass(v)}">${fmtPct(v)}</td>`;
    const filters = [["pull", "nur EMA21-Pullback"], ["noext", "ohne Extended"], ["both", "nur Leader ∩ Potent"]];
    const filterHtml = filters.map(([k, label]) => `<button type="button" class="btn${mChip === k ? " active" : ""}" data-mf="${k}">${label}</button>`).join("");
    box.innerHTML = (multi ? `<div style="margin-bottom:8px"><span class="hint">Mehrfach-Treffer über die Screener:</span><br>${multi}</div>` : "") +
      `<div class="controls" style="margin-bottom:8px">${filterHtml}</div>` +
      `<div style="margin-bottom:6px"><span class="hint">Themen (Klick = filtern):</span><br>${chips}</div>` +
      `<div class="controls" style="margin-bottom:8px"><button class="btn btn-link" data-act="all">Alle → Watchlist</button><button class="btn btn-link" data-act="csv">CSV</button></div>` +
      (rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" style="cursor:pointer" title="Sortieren">${l}${mSort && mSort.k === k ? (mSort.d > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}<th>Setup</th><th></th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td><a href="#" data-chart="${esc(r.ticker)}"><strong>${esc(r.ticker)}</strong></a>${r.mega && mTab !== "mega" ? ' <span class="badge offline" style="margin:0;font-size:10px">Top 10</span>' : ""}</td><td class="muted">${esc(r.theme)}${r.name ? " · " + esc(r.name) : ""}</td><td>${fmtPrice(r.close)}</td>${pm ? pc(r.premkt) : ""}${pc(r.perf1w)}${pc(r.perf1m)}${mTab === "etfs" ? pc(r.rel) : ""}<td>${r.rs ?? "—"}</td>${pc(r.distHigh)}${pc(r.distEma21)}<td>${fmtPrice(r.vol1w, 1)}</td><td>${Number(r.dv).toLocaleString("de-DE")}</td><td>${tagsOf(r).map((x) => `<span class="structure-tag">${x}</span>`).join(" ")}</td><td><button class="btn" data-add="${esc(r.ticker)}" style="padding:2px 8px" aria-label="${esc(r.ticker)} zur Watchlist">+</button></td></tr>`).join("") + "</tbody></table></div>"
      : '<p class="hint">Daten geladen – aktuell keine Treffer in diesem Tab' + (pm ? " (Pre-Market-Daten gibt es nur kurz vor/zu US-Handelszeiten)." : ".") + "</p>") + analyze(mTab, all);
    const d = (x) => (x ? new Date(x).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "—");
    const phase = usSessionPhase();
    const pmFresh = phase.state === "Pre-Market" ? "" : " (letzte Kerze vor der Regular Session, nicht der Live-Kurs)";
    $("#mlBoardMeta").textContent = "Stand: " + d(META.generated) + (pm ? " · Pre-Market-Kurse: " + d(MARTIN.premktAt) + pmFresh : "");
  }
  function initMartin() {
    $("#mlBoardTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) { mTab = b.dataset.tab; mTheme = null; mSort = null; renderMartin(); } });
    $("#mlBoard").addEventListener("click", (e) => {
      const hd = e.target.closest("th[data-k]"); if (hd) { const k = hd.dataset.k; mSort = mSort && mSort.k === k ? { k, d: -mSort.d } : { k, d: k === "ticker" || k === "theme" ? 1 : -1 }; renderMartin(); return; }
      const mf = e.target.closest("[data-mf]"); if (mf) { mChip = mChip === mf.dataset.mf ? "" : mf.dataset.mf; renderMartin(); return; }
      const chp = e.target.closest("[data-th]"); if (chp) { mTheme = mTheme === chp.dataset.th ? null : chp.dataset.th; renderMartin(); return; }
      const ac = e.target.closest("[data-act]");
      if (ac) {
        const rs = MARTIN[mTab] || [];
        if (ac.dataset.act === "all") { setWatchlist([...new Set([...getWatchlist(), ...rs.map((r) => r.ticker)])]); renderWatchlist(); toast(rs.length + " Titel auf der Watchlist"); }
        else download(["Ticker,Thema,Kurs,1W %,1M %,RS,Vol1W %,Mio $/Tag,Δ EMA21 %,vs 52W-Hoch %,Pre-Mkt %", ...rs.map((r) => [r.ticker, r.theme, r.close, r.perf1w, r.perf1m, r.rs, r.vol1w, r.dv, r.distEma21, r.distHigh, r.premkt].map((v) => v ?? "").join(","))].join("\n"), "pulse-" + mTab + ".csv", "text/csv");
        return;
      }
      const c = e.target.closest("[data-chart]"), a = e.target.closest("[data-add]");
      if (c) { e.preventDefault(); loadTradingViewInto("mlTvChart", c.dataset.chart); document.getElementById("mlTvChart").scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (a) { const w = getWatchlist(); if (!w.includes(a.dataset.add)) { setWatchlist([...w, a.dataset.add]); renderWatchlist(); } toast(a.dataset.add + " auf der Watchlist"); }
    });
  }
  let EARN = null;
  function earnInfo(t) {
    const m = EARN?.map?.[t]; if (!m) return null;
    const days = Math.round((new Date(m.date + "T00:00:00Z") - new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z")) / 864e5);
    return days < 0 ? null : { days, date: m.date, hour: ({ bmo: "vor Börse", amc: "nach Börse", dmh: "im Handel" })[m.hour] || "" };
  }
  const dDE = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("de-DE", { timeZone: "UTC" });
  function renderEarnRadar() {
    const box = $("#earnRadar"); if (!box) return;
    if (!EARN) { box.innerHTML = '<h3>Earnings-Radar</h3><p class="hint">Keine Earnings-Daten. Lege in GitHub unter Settings → Secrets → Actions das Secret <code>FINNHUB_KEY</code> an und starte die Action „update-data“ neu.</p>'; return; }
    const src = {}, add = (t, s) => (src[t] = [...new Set([...(src[t] || []), s])]);
    getWatchlist().forEach((t) => add(t, "Watchlist")); jLoad().filter((t) => !Number.isFinite(t.exit)).forEach((t) => add(t.ticker, "Journal (offen)"));
    if (MARTIN) ["leader", "potent", "premarket", "mega"].forEach((k) => (MARTIN[k] || []).forEach((r) => add(r.ticker, "Board")));
    const rows = Object.entries(src).map(([t, s]) => ({ t, s, e: earnInfo(t) })).filter((x) => x.e && x.e.days <= 14).sort((a, b) => a.e.days - b.e.days);
    box.innerHTML = "<h3>Earnings-Radar (nächste 14 Tage)</h3>" + (rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Ticker</th><th>Datum</th><th>Zeitpunkt</th><th>in</th><th>Quelle</th></tr></thead><tbody>${rows.map((x) => `<tr><td><strong>${esc(x.t)}</strong></td><td>${dDE(x.e.date)}</td><td class="muted">${esc(x.e.hour)}</td><td class="${x.e.days <= 2 ? "neg" : ""}">${x.e.days === 0 ? "heute" : x.e.days + " T."}</td><td class="muted">${esc(x.s.join(", "))}</td></tr>`).join("")}</tbody></table></div>` : '<p class="hint">Keine Earnings für Watchlist, offene Trades oder Board-Titel in den nächsten 14 Tagen.</p>') +
      `<p class="hint" style="margin-top:8px">Quelle: Finnhub · Stand ${new Date(EARN.asOf).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} · Termine können sich ändern; Stops schützen nicht vor Gaps über Earnings.</p>`;
  }
  let DATASTATE = "missing", SNAPSHOT_OFFLINE = false;
  const DEMO_QUERY = new URLSearchParams(location.search).get("demo") === "1";
  function berlinStamp(value) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" }) + " · Berlin" : "unbekannt";
  }
  function namedSymbols(list) {
    return Array.isArray(list) && list.length ? " (" + list.join(", ") + ")" : "";
  }
  function updateBanner() {
    const b = $("#statusBanner"); if (!b) return;
    const text = $("#bannerText"), extra = $("#bannerExtra"), toggle = $("#bannerToggle"), retry = $("#bannerRetry");
    let cls = "warn", main = "", detail = "";
    if (DATASTATE === "unreachable") main = "Daten nicht erreichbar. Erneut versuchen.";
    else if (DATASTATE === "demo" && DEMO_QUERY && !META.generated) main = "DEMO · Beispieldaten über ?demo=1. Keine veröffentlichten Marktdaten.";
    else if (DATASTATE === "demo") main = "DEMO – Platzhalterdaten. Die Action „update-data“ ist noch nicht gelaufen.";
    else if (DATASTATE === "missing") main = "Daten nicht erreichbar. Erneut versuchen.";
    else {
      const hrs = (Date.now() - new Date(META.generated)) / 36e5, when = berlinStamp(META.generated);
      const lim = staleHoursLimit();
      const sessionNote = isUsExtendedWeek() ? "" : " · Wochenend-Lücke 23/5 (höhere Alters-Toleranz)";
      if (!Number.isFinite(hrs)) main = "Datenstand ohne gültigen Zeitstempel.";
      else if (SNAPSHOT_OFFLINE) main = `OFFLINE · Letzter gespeicherter Stand ${when}`;
      else if (hrs > lim) main = `Datenstand veraltet (Stand ${when}, vor ${Math.round(hrs)} Std.).`;
      else { cls = "ok"; main = `Datenstand · ${when}${sessionNote}`; }
      const notes = [];
      if (META.partial) notes.push(`Teilweise Daten (${META.failed ?? "?"} Abrufe fehlgeschlagen)`);
      const quoteMiss = META.quoteMiss || 0, quoteFallback = META.quoteFallback || 0, quoteRoll = META.quoteRoll || 0;
      const symbols = META.quoteSymbols || {};
      if (quoteMiss > 0 || quoteFallback > 0) notes.push(`Futures-Fallback ${quoteFallback}×${namedSymbols(symbols.fallback)}, ${quoteMiss} ohne Kerze`);
      if ((META.sectionFallback || 0) > 0) notes.push(`Abschnitt übernommen ${META.sectionFallback}×${namedSymbols(META.sectionKept)}`);
      if (quoteRoll > 0 && notes.length) notes.push(`Roll/offen ${quoteRoll}×${namedSymbols(symbols.roll)}`);
      else if (quoteRoll > 0) main += ` · Roll/offen ${quoteRoll}×${namedSymbols(symbols.roll)}`;
      if (notes.length) { cls = "warn"; detail = notes.join(" · "); main += " · Hinweise"; }
    }
    if (text) text.textContent = main; else b.textContent = main;
    if (extra) {
      extra.textContent = detail;
      extra.hidden = !detail || extra.dataset.open !== "1";
    }
    if (toggle) toggle.hidden = !detail;
    if (retry) retry.hidden = DATASTATE !== "unreachable";
    b.className = "status-banner " + cls;
  }
  let STATIC_Q = null, DEMO = true, META = {}, UNIVERSE = [];
  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
  function offerReload() {
    if (document.getElementById("updateReady")) return;
    const bar = document.createElement("div");
    bar.id = "updateReady";
    bar.className = "update-ready";
    bar.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = "Neue Version liegt bereit.";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Neu laden";
    button.addEventListener("click", () => { button.disabled = true; location.reload(); });
    bar.append(text, button);
    document.body.appendChild(bar);
  }
  const clean = (v) => (typeof v === "string" ? v.replace(/[<>`]/g, "") : Array.isArray(v) ? v.map(clean) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v);
  async function loadStaticData() {
    try {
      const r = await fetch("data.json", { cache: "no-cache", signal: AbortSignal.timeout(8000) }); if (!r.ok) return false;
      const j = clean(await r.json());
      const demo = j?.meta?.demo === true;
      if (!demo && (!Number.isFinite(Date.parse(j?.meta?.generated))
        || !Array.isArray(j.regime?.components) || !j.regime.components.length || !j.health?.mas || !Array.isArray(j.health.series) || !Array.isArray(j.health.breadth)
        || !["changes", "narratives", "opportunities", "screener"].every((k) => Array.isArray(j[k]))
        || !["us", "global", "cmdty"].every((k) => Array.isArray(j.quotes?.[k])))) return false;
      if (DATASTATE === "live" && (demo || Date.parse(j.meta.generated) < Date.parse(META.generated))) return false;
      SNAPSHOT_OFFLINE = r.headers?.get("X-Pulse-Cache") === "offline";
      META = j.meta; DEMO = demo; DATASTATE = DEMO ? "demo" : "live";
      if (Array.isArray(META.holidays) && META.holidays.length && META.holidays.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) activeHol = META.holidays;
      UNIVERSE = Array.isArray(j.universe) ? j.universe : [];
      if (!DEMO) {
        DATA = { ...FALLBACK, meta: j.meta, changes: j.changes, history: Array.isArray(j.history) ? j.history : [], regime: j.regime, health: j.health, narratives: j.narratives, opportunities: j.opportunities, screener: j.screener, scan: Array.isArray(j.scan) ? j.scan : [], universe: UNIVERSE, martin: j.martin || null, episodic: j.episodic || null, momentumMap: j.momentumMap || null, crypto: j.crypto || null, macro: j.macro || null };
        STATIC_Q = j.quotes; MARTIN = j.martin || null; EARN = j.earnings || null;
      }
      return true;
    } catch { return false; }
  }
  function renderSnapshot() {
    updateBanner();
    if (DATASTATE === "unreachable") {
      const badge = $("#dataBadge");
      if (badge) { badge.className = "badge offline"; badge.textContent = "KEINE DATEN"; }
      const status = $("#statusBar");
      if (status) status.textContent = "Daten nicht erreichbar";
      return;
    }
    ["overview", "makro", "krypto", "regime", "health", "narratives", "opportunities", "screener"].forEach((id) => {
      const h = $("#" + id + " .section-header"); if (!h) return;
      let b = h.querySelector(".snapshot-badge");
      if (!b) {
        b = document.createElement("span"); b.style.margin = "0 0 0 8px";
        h.insertBefore(b, h.querySelector(".section-desc"));
      }
      b.className = "badge snapshot-badge " + (DEMO || SNAPSHOT_OFFLINE || META.partial || (Date.now() - Date.parse(META.generated)) / 36e5 > staleHoursLimit() ? "offline" : "live");
      b.textContent = DEMO ? "DEMO-DATEN" : "Stand " + berlinStamp(META.generated);
    });
    [renderExecutive, renderMacro, renderCryptoDesk, renderRegime, renderHealth, renderNarratives, renderOpportunities, renderScreener, renderEpisodic, renderAnalyses, renderMartin, renderEarnRadar, renderCryptoScan, renderAlarms].forEach((fn) => {
      try { fn(); } catch (err) { console.error(fn.name, err); }
    });
  }
  async function refreshSnapshot(feedback, quiet) {
    const buttons = [$("#refreshAllBtn"), $("#watchRefreshBtn")].filter(Boolean);
    if (buttons.some((b) => b.disabled)) return;
    buttons.forEach((b) => { b.disabled = true; });
    if (feedback && !quiet) {
      feedback.classList.remove("neg");
      feedback.textContent = "Datenstand wird abgerufen …";
    }
    try {
      const previous = META.generated;
      const ok = await loadStaticData();
      if (ok) { renderSnapshot(); calcPosition(); }
      const message = (!ok && DATASTATE === "live") || (ok && SNAPSHOT_OFFLINE) ? "Abruf fehlgeschlagen. Der letzte Datenstand bleibt sichtbar."
        : !ok || DEMO ? "Kein veröffentlichter Marktdatenstand verfügbar."
        : META.generated === previous ? "Kein neuerer Datenstand verfügbar."
        : "Neuer Datenstand: " + berlinStamp(META.generated);
      if (feedback && !quiet) feedback.textContent = message;
      else if (ok && !DEMO && META.generated !== previous) toast(message);
      if (DATASTATE !== "unreachable") { loadMarketData(); renderWatchlist(); }
    } finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  let retryAttempt = 0, retryTimer = 0, dataFlight = null;
  function pullData() {
    if (dataFlight) return dataFlight;
    dataFlight = (async () => {
      try {
        const ok = await loadStaticData();
        if (!ok) return false;
        clearTimeout(retryTimer);
        retryAttempt = 0;
        renderSnapshot();
        loadMarketData();
        renderWatchlist();
        return true;
      } finally { dataFlight = null; }
    })();
    return dataFlight;
  }
  function scheduleDataRetry() {
    const waits = [2000, 5000, 15000, 30000, 60000];
    if (DATASTATE !== "unreachable" || retryAttempt >= waits.length) return;
    const wait = waits[retryAttempt];
    retryAttempt += 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(async () => {
      if (!document.body || !document.body.isConnected) return;
      const ok = await pullData();
      if (!ok && DATASTATE === "unreachable") { updateBanner(); scheduleDataRetry(); }
    }, wait);
  }
  let lastAuto = 0;
  async function autoRefresh() {
    if (document.visibilityState === "hidden" || DATASTATE !== "live") return;
    if (Date.now() - lastAuto < 60000) return;
    lastAuto = Date.now();
    await refreshSnapshot($("#refreshFeedback"), true);
  }
  function wakeData() {
    if (document.visibilityState === "hidden") return;
    if (DATASTATE !== "unreachable") { autoRefresh(); return; }
    clearTimeout(retryTimer);
    retryAttempt = 0;
    pullData().then((ok) => {
      if (!ok && document.body && document.body.isConnected && DATASTATE === "unreachable") { updateBanner(); scheduleDataRetry(); }
    });
  }

  // ── Auth gate (client-side; SHA-256, session) ──────────────
  const GATE_HASH = "c703d638a9f19357219e6a429db1b932d97c413c779b12aca008cece88f977fb";
  const GATE_KEY = "pulse_gate_ok";

  async function sha256hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function unlockUI() {
    const gate = document.getElementById("authGate");
    const shell = document.getElementById("appShell");
    if (gate) gate.classList.add("hidden");
    if (shell) shell.classList.remove("auth-locked");
  }

  async function tryUnlock(pw) {
    const err = document.getElementById("authErr");
    if (!pw) {
      if (err) err.textContent = "Bitte Passwort eingeben.";
      return false;
    }
    const hex = await sha256hex(pw);
    if (hex !== GATE_HASH) {
      if (err) err.textContent = "Falsches Passwort.";
      return false;
    }
    try { sessionStorage.setItem(GATE_KEY, "1"); } catch (_) {}
    if (err) err.textContent = "";
    unlockUI();
    return true;
  }

  function bindGate() {
    const btn = document.getElementById("authBtn");
    const input = document.getElementById("authPass");
    if (btn) btn.addEventListener("click", async () => { if (await tryUnlock((input && input.value) || "")) init(); });
    if (input) input.addEventListener("keydown", async (e) => {
      if (e.key === "Enter") { e.preventDefault(); if (await tryUnlock(input.value || "")) init(); }
    });
  }

  function isUnlocked() {
    try { return sessionStorage.getItem(GATE_KEY) === "1"; } catch { return false; }
  }

  function bindChat() {
    const open = document.getElementById("chatOpen");
    const panel = document.getElementById("chatPanel");
    if (!open || !panel || open.dataset.bound) return;
    open.dataset.bound = "1";
    open.disabled = false;
    open.addEventListener("click", async () => {
      if (panel.dataset.ready === "1") {
        const show = panel.hidden;
        panel.hidden = !show;
        open.setAttribute("aria-expanded", show ? "true" : "false");
        if (show) { window.dispatchEvent(new Event("resize")); document.getElementById("chatInput")?.focus(); }
        else open.focus();
        return;
      }
      open.disabled = true;
      try {
        const SHELL_V = "pulse-d04413c4";
        const mod = await import(new URL("chat.js?v=" + SHELL_V, location.href).href);
        mod.mountChat(panel, () => ({ regime: DATA.regime, health: DATA.health, narratives: DATA.narratives, opportunities: DATA.opportunities, screener: DATA.screener, universe: UNIVERSE, generated: META.generated }), getGeminiKey);
        panel.dataset.ready = "1";
        panel.hidden = false;
        open.setAttribute("aria-expanded", "true");
        window.dispatchEvent(new Event("resize"));
        document.getElementById("chatInput")?.focus();
      } catch {
        toast("Der Chat konnte nicht geladen werden.");
      } finally {
        open.disabled = false;
      }
    });
  }

  let booted = false;
  async function init() {
    if (booted) return;
    booted = true;
    updateClock();
    setInterval(updateClock, 1000);
    setInterval(updateSessionClock, 30000);
    initScrollspy();
    const loaded = await loadStaticData();
    if (!loaded) {
      if (DEMO_QUERY) { DEMO = true; DATASTATE = "demo"; META = {}; }
      else { DEMO = false; DATASTATE = "unreachable"; }
    }
    const toggle = $("#bannerToggle"), extra = $("#bannerExtra"), retry = $("#bannerRetry");
    if (toggle && extra && !toggle.dataset.bound) {
      toggle.dataset.bound = "1";
      toggle.addEventListener("click", () => {
        const open = extra.dataset.open === "1";
        extra.dataset.open = open ? "0" : "1";
        extra.hidden = open;
        toggle.textContent = open ? "Details" : "Weniger";
        toggle.setAttribute("aria-expanded", open ? "false" : "true");
      });
    }
    if (retry && !retry.dataset.bound) {
      retry.dataset.bound = "1";
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        const ok = await pullData();
        if (!ok) updateBanner();
        retry.disabled = false;
      });
    }
    bindChat();
    renderSnapshot(); setInterval(updateBanner, 300000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wakeData(); });
    window.addEventListener("online", wakeData);
    setInterval(autoRefresh, 20 * 60 * 1000);
    if (DATASTATE === "unreachable") scheduleDataRetry();
    loadCalcPrefs();
    bindUI();
    $$("input[type=number]").forEach((i) => (i.inputMode = "decimal"));
    $$(".btn-group").forEach((g) => g.setAttribute("role", "group"));
    calcPosition();
    calcExpectancy();
    initJournal(); initSettings(); initMartin();
    renderWatchlist();
    if ($("#apiStatus")) $("#apiStatus").textContent = apiStatusText();
    if (DATASTATE !== "unreachable") loadMarketData();
    [["mlTvChart", "NASDAQ:QQQ"], ["qqTvChart", "NASDAQ:QQQ"], ["gcrTvChart", "BINANCE:BTCUSDT"]].forEach(([id, sy]) => {
      const h = document.getElementById(id); if (!h) return;
      new IntersectionObserver((en, ob) => { if (en[0].isIntersecting) { ob.disconnect(); if (!h.querySelector("iframe")) loadTradingViewInto(id, sy); } }, { rootMargin: "300px" }).observe(h);
    });
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data && event.data.type === "pulse-update") offerReload();
      });
    }
    drawPlaybookCharts();
    { let t; const redraw = () => { clearTimeout(t); t = setTimeout(() => { drawChart(); drawHist(); drawOverviewCharts(); drawPlaybookCharts(); renderMacro(); renderCryptoDesk(); }, 150); };
      window.addEventListener("resize", redraw);
      if (window.ResizeObserver) {
        const watch = new ResizeObserver(redraw);
        ["qqqChart", "breadthChart", "impulseChart", "mcclellanChart", "regimeHist", "mlUsicChart", "mlStopChart", "qqMilestoneChart", "qqExpectancyChart", "macroM2", "macroTnx", "macroCurve", "macroDxy", "cryptoDomChart", "cryptoExChart", "cryptoFearChart"].forEach((id) => {
          const el = document.getElementById(id);
          if (el && el.parentElement) watch.observe(el.parentElement);
        });
      }
    }
  }

  function boot() {
    bindGate();
    if (isUnlocked()) {
      unlockUI();
      init();
    } else {
      const input = document.getElementById("authPass");
      if (input) setTimeout(() => input.focus(), 50);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
