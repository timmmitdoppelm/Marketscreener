// Tageslage für den Krypto-Tab: Fondsflüsse, Breite, Liquidationen, Hebel und Nachrichten.
const MONTHS = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
const BREADTH = ["BTC", "ETH", "SOL", "LINK", "AAVE", "XRP"];
const CONTRACT = { BTC: 0.01, ETH: 0.1, SOL: 1 };
const BROWSER = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36", Accept: "text/html,application/json,*/*" };

const r1 = (value) => value == null || !Number.isFinite(+value) ? null : +(+value).toFixed(1);
const r2 = (value) => value == null || !Number.isFinite(+value) ? null : +(+value).toFixed(2);

function decode(text) {
  return String(text || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function flowValue(token) {
  if (!token || token === "-") return null;
  const neg = token.startsWith("(") && token.endsWith(")");
  const n = Number(token.replace(/[(),]/g, ""));
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

export function parseFlowCsv(csv) {
  const lines = String(csv || "").trim().split(/\r?\n/).filter((line) => line && !line.startsWith("#"));
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  const dateAt = header.indexOf("date");
  const netAt = header.indexOf("net_usd");
  if (dateAt < 0 || netAt < 0) return [];
  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const d = cells[dateAt];
    const usd = Number(cells[netAt]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(usd)) continue;
    rows.push({ d, v: r1(usd / 1e6) });
  }
  return rows;
}

export function parseFarside(html) {
  const rows = [];
  for (const match of String(html || "").matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const text = decode(match[0]);
    const hit = text.match(/^(\d{1,2}) ([A-Za-z]{3}) (20\d{2}) (.+)$/);
    if (!hit || !MONTHS[hit[2]]) continue;
    const cells = hit[4].split(" ");
    if (cells.filter((cell) => cell === "-").length > cells.length / 2) continue;
    const value = flowValue(cells.at(-1));
    if (value == null) continue;
    rows.push({ d: `${hit[3]}-${MONTHS[hit[2]]}-${hit[1].padStart(2, "0")}`, v: value });
  }
  return rows;
}

function weekSum(rows) {
  const slice = (rows || []).slice(-5);
  if (slice.length < 3) return null;
  return r1(slice.reduce((sum, row) => sum + row.v, 0));
}

function plain(value) {
  if (value == null || !Number.isFinite(value)) return "ohne Stand";
  const sign = value > 0 ? "+" : "";
  return sign + value.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Mio. $";
}

function pct(value) {
  if (value == null || !Number.isFinite(value)) return "ohne Stand";
  return (value > 0 ? "+" : "") + value.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " %";
}

const ONCHAIN_GAPS = [
  "Wallet-Kohorten ab 1, 10, 100, 1.000 und 10.000 BTC",
  "Netto-Positionsänderung der Langfristhalter",
  "USDT- und USDC-Bestand auf Börsen",
  "USDT-Börsen-Nettofluss",
  "Liquidationskarte",
  "Anzahl der Ein- und Auszahlungen",
  "Holder Accumulation Ratio",
];

function emaSeries(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  const out = Array(period - 1).fill(null);
  out.push(prev);
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function weeklyMacd(daily) {
  const weeks = [];
  for (const row of daily || []) {
    if (!row || !Number.isFinite(row.v) || !/^\d{4}-\d{2}-\d{2}$/.test(row.d)) continue;
    const date = new Date(row.d + "T00:00:00Z");
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    const key = date.getUTCFullYear() + "-W" + String(week).padStart(2, "0");
    if (!weeks.length || weeks.at(-1).key !== key) weeks.push({ key, d: row.d, v: row.v });
    else { weeks.at(-1).d = row.d; weeks.at(-1).v = row.v; }
  }
  const closes = weeks.map((row) => row.v);
  const fast = emaSeries(closes, 12);
  const slow = emaSeries(closes, 26);
  const macd = closes.map((_, i) => fast[i] == null || slow[i] == null ? null : fast[i] - slow[i]);
  const macdVals = macd.filter((value) => value != null);
  const signalRaw = emaSeries(macdVals, 9);
  const signal = [];
  let seen = 0;
  for (const value of macd) {
    if (value == null) signal.push(null);
    else { signal.push(signalRaw[seen] ?? null); seen += 1; }
  }
  const last = weeks.length - 1;
  if (last < 1 || macd[last] == null || signal[last] == null || macd[last - 1] == null || signal[last - 1] == null) return null;
  const hist = macd[last] - signal[last];
  const prevHist = macd[last - 1] - signal[last - 1];
  return {
    week: weeks[last].d,
    close: r2(weeks[last].v),
    macd: r2(macd[last]),
    signal: r2(signal[last]),
    hist: r2(hist),
    rising: hist > prevHist,
    above: macd[last] >= signal[last],
    series: weeks.slice(-26).map((row, i, all) => {
      const idx = weeks.length - all.length + i;
      return { d: row.d, v: macd[idx] == null || signal[idx] == null ? null : r2(macd[idx] - signal[idx]) };
    }).filter((row) => row.v != null),
  };
}

function changePct(series, days) {
  if (!series || series.length <= days) return null;
  const now = series.at(-1).v;
  const prev = series.at(-1 - days).v;
  if (!Number.isFinite(now) || !Number.isFinite(prev) || prev === 0) return null;
  return r2((now / prev - 1) * 100);
}

export function buildOnchainText(onchain) {
  if (!onchain) return "";
  const parts = [];
  if (onchain.mvrv && onchain.mvrv.value != null) {
    parts.push(`Das MVRV steht bei ${onchain.mvrv.value.toLocaleString("de-DE", { maximumFractionDigits: 3 })}.`);
    if (onchain.realizedPrice != null) parts.push(`Der daraus abgeleitete realisierte Preis liegt bei ${Math.round(onchain.realizedPrice).toLocaleString("de-DE")} $.`);
  }
  if (onchain.exchangeReserve && onchain.exchangeReserve.value != null) {
    const ch = onchain.exchangeReserve.change7;
    parts.push(`Auf den von Coin Metrics erfassten Börsen liegen ${Math.round(onchain.exchangeReserve.value).toLocaleString("de-DE")} BTC${ch == null ? "" : ", über sieben Tage " + pct(ch)}.`);
  }
  if (onchain.exchangeNet && onchain.exchangeNet.last != null) {
    const flow = onchain.exchangeNet.last;
    parts.push(`Der Nettofluss der Börsen lag zuletzt bei ${flow > 0 ? "+" : ""}${Math.round(flow).toLocaleString("de-DE")} BTC.`);
  }
  if (onchain.supplyProfitShare != null) parts.push(`${onchain.supplyProfitShare.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % des erfassten Angebots liegen im Gewinn.`);
  if (onchain.ssr && onchain.ssr.value != null) parts.push(`Die Stablecoin-Supply-Ratio aus Bitcoin-Marktkapitalisierung und USDT plus USDC steht bei ${onchain.ssr.value.toLocaleString("de-DE", { maximumFractionDigits: 2 })}.`);
  if (onchain.weekly && onchain.weekly.above != null) {
    parts.push(`Im Wochenchart liegt der MACD ${onchain.weekly.above ? "über" : "unter"} seiner Signallinie, das Histogramm ${onchain.weekly.rising ? "steigt" : "fällt"}.`);
  }
  return parts.join(" ");
}

export function buildBriefText({ breadth, flows, liquidations, openInterest, fear, onchain }) {
  const btc = (breadth || []).find((row) => row.symbol === "BTC");
  const up = (breadth || []).filter((row) => row.perf7 != null && row.perf7 > 0).length;
  const known = (breadth || []).filter((row) => row.perf7 != null).length;
  const btcFlow = flows && flows.btc ? flows.btc.week : null;
  const ethFlow = flows && flows.eth ? flows.eth.week : null;
  const liq = (liquidations || []).find((row) => row.symbol === "BTC");
  const oi = (openInterest || []).find((row) => row.symbol === "BTC");
  const parts = [];
  parts.push(`Bitcoin liegt über sieben Tage bei ${pct(btc && btc.perf7)}.`);
  if (known) parts.push(`Von ${known} beobachteten Werten liegen ${up} im Plus.`);
  if (btcFlow != null) parts.push(`Die US-Spot-Bitcoin-ETFs haben über die letzten gemeldeten Sitzungen ${plain(btcFlow)} netto bewegt.`);
  if (ethFlow != null) parts.push(`Bei den Ether-Fonds sind es ${plain(ethFlow)}.`);
  if (liq && (liq.longUsd != null || liq.shortUsd != null)) {
    const side = (liq.shortUsd || 0) > (liq.longUsd || 0) ? "Short-Seite" : "Long-Seite";
    parts.push(`Auf OKX trafen die Bitcoin-Liquidationen im erfassten Fenster stärker die ${side}.`);
  }
  if (oi && oi.change7 != null) parts.push(`Das offene Interesse im Bitcoin-Swap änderte sich über sieben Tage um ${pct(oi.change7)}.`);
  if (fear && fear.value != null) parts.push(`Fear and Greed steht bei ${fear.value}, ${fear.label || "ohne Bezeichnung"}.`);
  const chain = buildOnchainText(onchain);
  if (chain) parts.push(chain);
  parts.push("Fondsflüsse, erzwungene Schließungen, Börsenbestände und der Kassakurs sind getrennte Größen. Keine Anlageberatung.");
  return parts.join(" ");
}

export function mockBrief() {
  const days = Array.from({ length: 8 }, (_, i) => ({ d: `2026-12-${String(i + 10).padStart(2, "0")}`, v: i % 2 ? 40 : -25 }));
  const breadth = BREADTH.map((symbol, i) => ({ symbol, name: symbol, price: 100 - i, perf7: 3 - i }));
  const flows = {
    btc: { week: 12.5, last: days.at(-1), series: days },
    eth: { week: -4.2, last: days.at(-1), series: days },
    sol: { week: 0.4, last: days.at(-1), series: days },
  };
  const liquidations = ["BTC", "ETH", "SOL"].map((symbol) => ({ symbol, longUsd: 12e6, shortUsd: 18e6, hours: 24, count: 40 }));
  const openInterest = ["BTC", "ETH", "SOL"].map((symbol) => ({ symbol, usd: 1.5e9, change7: -2.4, series: days.map((row) => ({ d: row.d, v: 1.5e9 + row.v * 1e6 })) }));
  const news = [
    { title: "MOCK-Meldung zum Kryptomarkt", url: "https://cointelegraph.com/", source: "Cointelegraph", published: "2026-12-30T12:00:00.000Z", summary: "Platzhalter für den Testlauf." },
  ];
  const fear = { value: 22, label: "Fear" };
  const onchain = {
    asOf: "2026-12-17",
    mvrv: { value: 0.98, series: days.map((row, i) => ({ d: row.d, v: 0.95 + i * 0.004 })) },
    realizedPrice: 49000,
    price: 48000,
    exchangeReserve: { value: 2400000, change7: -0.4, change30: -1.1, series: days.map((row, i) => ({ d: row.d, v: 2410000 - i * 800 })) },
    exchangeNet: { last: -420, series: days.map((row, i) => ({ d: row.d, v: i % 2 ? -300 : 180 })) },
    supplyProfit: { value: 10.2e6, series: days.map((row) => ({ d: row.d, v: 10e6 })) },
    supplyLoss: { value: 9.8e6, series: days.map((row) => ({ d: row.d, v: 9.8e6 })) },
    supplyProfitShare: 51.0,
    realizedLoss: { value: -6.7e8, series: days.map((row) => ({ d: row.d, v: -5e8 })) },
    ssr: { value: 4.1, series: days.map((row, i) => ({ d: row.d, v: 4 + i * 0.01 })) },
    bitfinexLong: { value: 93000, change7: 1.2, series: days.map((row, i) => ({ d: row.d, v: 92000 + i * 80 })) },
    weekly: { week: "2026-12-17", close: 48000, macd: -120, signal: -80, hist: -40, rising: false, above: false, series: days.map((row, i) => ({ d: row.d, v: -20 - i })) },
    flash: false,
    gaps: ONCHAIN_GAPS,
    note: "MOCK",
  };
  return {
    summary: buildBriefText({ breadth, flows, liquidations, openInterest, fear, onchain }),
    breadth, flows, liquidations, openInterest, news, onchain,
    note: "MOCK",
    missing: [],
  };
}

async function readText(pull, url) {
  const response = await pull(url, BROWSER);
  if (!response || !response.ok) throw new Error("HTTP " + (response && response.status));
  return response.text();
}

async function readJson(pull, url) {
  const response = await pull(url, { ...BROWSER, Accept: "application/json" });
  if (!response || !response.ok) throw new Error("HTTP " + (response && response.status));
  return response.json();
}

async function loadFlows(pull, missing) {
  const out = {};
  for (const [key, url] of [["btc", "https://www.f1ow.com/etf-flows/btc/flows.csv"], ["eth", "https://www.f1ow.com/etf-flows/eth/flows.csv"], ["sol", "https://www.f1ow.com/etf-flows/sol/flows.csv"]]) {
    try {
      const series = parseFlowCsv(await readText(pull, url)).slice(-15);
      if (series.length < 3) throw new Error("zu wenige Sitzungen");
      out[key] = { week: weekSum(series), last: series.at(-1), series };
    } catch (error) {
      missing.push("ETF " + key.toUpperCase());
      console.warn("ETF-Fluss", key, error.message || error);
      out[key] = { week: null, last: null, series: [] };
    }
  }
  return out;
}

async function loadLiquidations(pull, missing) {
  const since = Date.now() - 24 * 3600 * 1000;
  const rows = [];
  for (const symbol of ["BTC", "ETH", "SOL"]) {
    try {
      let after = "";
      let longUsd = 0, shortUsd = 0, count = 0, oldest = Date.now();
      for (let page = 0; page < 20; page++) {
        const url = `https://www.okx.com/api/v5/public/liquidation-orders?instType=SWAP&uly=${symbol}-USDT&state=filled&limit=100${after ? "&after=" + after : ""}`;
        const payload = await readJson(pull, url);
        const details = payload && payload.data && payload.data[0] && Array.isArray(payload.data[0].details) ? payload.data[0].details : [];
        if (!details.length) break;
        for (const item of details) {
          const ts = Number(item.ts);
          const px = Number(item.bkPx);
          const sz = Number(item.sz);
          if (!Number.isFinite(ts) || ts < since) continue;
          if (!Number.isFinite(px) || !Number.isFinite(sz)) continue;
          const usd = sz * CONTRACT[symbol] * px;
          if (item.posSide === "short") shortUsd += usd;
          else longUsd += usd;
          count += 1;
          if (ts < oldest) oldest = ts;
        }
        const lastTs = details.at(-1).ts;
        if (Number(lastTs) < since || lastTs === after) break;
        after = lastTs;
      }
      const hours = Math.max(1, Math.round((Date.now() - Math.min(oldest, Date.now())) / 3600000));
      rows.push({ symbol, longUsd: Math.round(longUsd), shortUsd: Math.round(shortUsd), hours: Math.min(24, hours), count });
    } catch (error) {
      missing.push("Liquidationen " + symbol);
      console.warn("Liquidationen", symbol, error.message || error);
    }
  }
  return rows;
}

async function loadOpenInterest(pull, missing) {
  const rows = [];
  for (const symbol of ["BTC", "ETH", "SOL"]) {
    try {
      const payload = await readJson(pull, `https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history?instId=${symbol}-USDT-SWAP&period=1D`);
      const series = (Array.isArray(payload && payload.data) ? payload.data : []).map((row) => ({
        d: new Date(Number(row[0])).toISOString().slice(0, 10),
        v: Number(row[3]),
      })).filter((row) => Number.isFinite(row.v)).reverse();
      if (series.length < 2) throw new Error("kurze Reihe");
      const now = series.at(-1).v;
      const prev = series.length > 7 ? series.at(-8).v : series[0].v;
      rows.push({ symbol, usd: Math.round(now), change7: prev ? r2((now / prev - 1) * 100) : null, series: series.slice(-21) });
    } catch (error) {
      missing.push("Open Interest " + symbol);
      console.warn("Open Interest", symbol, error.message || error);
    }
  }
  return rows;
}

function rssItems(xml, source) {
  const items = [];
  for (const match of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = match[1];
    const title = decode((block.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1]);
    const link = decode((block.match(/<link[^>]*>([\s\S]*?)<\/link>/) || [])[1]).split("?")[0];
    const published = Date.parse(decode((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/) || [])[1]));
    const summary = decode((block.match(/<description[^>]*>([\s\S]*?)<\/description>/) || [])[1]).slice(0, 220);
    if (!title || !/^https:\/\//.test(link)) continue;
    items.push({ title, url: link, source, published: Number.isFinite(published) ? new Date(published).toISOString() : null, summary });
  }
  return items;
}

async function loadNews(pull, missing) {
  const feeds = [
    ["Cointelegraph", "https://cointelegraph.com/rss"],
    ["The Block", "https://www.theblock.co/rss.xml"],
    ["Decrypt", "https://decrypt.co/feed"],
  ];
  const groups = [];
  for (const [source, url] of feeds) {
    let parsed = [];
    for (let attempt = 0; attempt < 2 && !parsed.length; attempt++) {
      try {
        const xml = await readText(pull, url);
        if (!xml.includes("<item")) throw new Error("kein RSS");
        parsed = rssItems(xml, source);
      } catch (error) {
        console.warn("News", source, error.message || error);
        if (attempt === 1) missing.push(source);
      }
    }
    if (parsed.length) groups.push(parsed.sort((a, b) => String(b.published || "").localeCompare(String(a.published || ""))));
  }
  const seen = new Set();
  const picked = [];
  for (let i = 0; picked.length < 8 && groups.some((group) => group[i]); i++) {
    for (const group of groups) {
      const item = group[i];
      if (!item || seen.has(item.url)) continue;
      seen.add(item.url);
      picked.push(item);
      if (picked.length === 8) break;
    }
  }
  return picked;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function seriesFrom(rows, key, digits = 2) {
  return rows.map((row) => {
    const v = num(row[key]);
    return v == null ? null : { d: String(row.time || row.d).slice(0, 10), v: digits == null ? v : +v.toFixed(digits) };
  }).filter(Boolean);
}

async function loadBitcoinData(pull, path, field, missing, label) {
  const start = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
  try {
    const rows = await readJson(pull, `https://bitcoin-data.com/v1/${path}?startday=${start}`);
    if (!Array.isArray(rows) || rows.length < 5) throw new Error("kurze Reihe");
    const series = rows.map((row) => {
      const v = num(row[field]);
      return v == null || !row.d ? null : { d: row.d, v };
    }).filter(Boolean);
    if (series.length < 5) throw new Error("kurze Reihe");
    return { value: series.at(-1).v, asOf: series.at(-1).d, series: series.slice(-60) };
  } catch (error) {
    missing.push(label);
    console.warn(label, error.message || error);
    return null;
  }
}

async function loadBitfinexLongs(pull, missing) {
  const series = [];
  try {
    for (let back = 20; back >= 0; back--) {
      const day = new Date(Date.now() - back * 86400000);
      const start = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
      const end = start + 86400000 - 1;
      const rows = await readJson(pull, `https://api-pub.bitfinex.com/v2/stats1/pos.size:1m:tBTCUSD:long/hist?limit=1&start=${start}&end=${end}&sort=-1`);
      const point = Array.isArray(rows) ? rows[0] : null;
      const v = point ? num(point[1]) : null;
      if (v != null) series.push({ d: new Date(start).toISOString().slice(0, 10), v: Math.round(v) });
    }
    if (series.length < 5) throw new Error("kurze Reihe");
    return { value: series.at(-1).v, change7: changePct(series, 7), series };
  } catch (error) {
    missing.push("Bitfinex-Longs");
    console.warn("Bitfinex-Longs", error.message || error);
    return null;
  }
}

async function loadStableCaps(pull, missing) {
  try {
    const caps = new Map();
    for (const id of [1, 2]) {
      const rows = await readJson(pull, `https://stablecoins.llama.fi/stablecoincharts/all?stablecoin=${id}`);
      if (!Array.isArray(rows)) throw new Error("keine Reihe");
      for (const row of rows.slice(-150)) {
        const d = new Date(Number(row.date) * 1000).toISOString().slice(0, 10);
        const v = num(row.totalCirculatingUSD && row.totalCirculatingUSD.peggedUSD);
        if (!d || v == null) continue;
        caps.set(d, (caps.get(d) || 0) + v);
      }
    }
    if (caps.size < 10) throw new Error("kurze Reihe");
    return caps;
  } catch (error) {
    missing.push("Stablecoin-Umlauf");
    console.warn("Stablecoin-Umlauf", error.message || error);
    return null;
  }
}

async function loadOnchain(pull, missing) {
  const start = new Date(Date.now() - 420 * 86400000).toISOString().slice(0, 10);
  let rows = [];
  try {
    const payload = await readJson(pull, `https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=CapMVRVCur,CapMrktCurUSD,SplyExNtv,FlowInExNtv,FlowOutExNtv,PriceUSD&frequency=1d&start_time=${start}&page_size=10000`);
    rows = Array.isArray(payload && payload.data) ? payload.data : [];
    if (rows.length < 40) throw new Error("kurze Reihe");
  } catch (error) {
    missing.push("Coin Metrics");
    console.warn("Coin Metrics", error.message || error);
  }
  const price = seriesFrom(rows, "PriceUSD", 2);
  const mvrvSeries = seriesFrom(rows, "CapMVRVCur", 4);
  const reserve = seriesFrom(rows, "SplyExNtv", 1);
  const inflow = seriesFrom(rows, "FlowInExNtv", 1);
  const outflow = seriesFrom(rows, "FlowOutExNtv", 1);
  const net = inflow.map((row) => {
    const out = outflow.find((item) => item.d === row.d);
    return out ? { d: row.d, v: +(row.v - out.v).toFixed(1) } : null;
  }).filter(Boolean);
  const last = rows.at(-1) || {};
  const flash = ["SplyExNtv-status", "FlowInExNtv-status", "FlowOutExNtv-status"].some((key) => last[key] === "flash");
  const mvrv = mvrvSeries.length ? mvrvSeries.at(-1).v : null;
  const spot = price.length ? price.at(-1).v : null;
  const realizedPrice = mvrv && spot ? spot / mvrv : null;
  const caps = await loadStableCaps(pull, missing);
  const market = seriesFrom(rows, "CapMrktCurUSD", 0);
  const ssrSeries = caps ? market.map((row) => {
    const stable = caps.get(row.d);
    return stable ? { d: row.d, v: +(row.v / stable).toFixed(3) } : null;
  }).filter(Boolean) : [];
  const supplyProfit = await loadBitcoinData(pull, "supply-profit", "supplyProfitBtc", missing, "Angebot im Gewinn");
  const supplyLoss = await loadBitcoinData(pull, "supply-loss", "supplyLossBtc", missing, "Angebot im Verlust");
  const realizedLoss = await loadBitcoinData(pull, "realized-loss", "realizedLoss", missing, "Realisierte Verluste");
  const profit = supplyProfit && supplyProfit.value;
  const loss = supplyLoss && supplyLoss.value;
  const share = profit != null && loss != null && profit + loss > 0 ? +((profit / (profit + loss)) * 100).toFixed(1) : null;
  const bitfinexLong = await loadBitfinexLongs(pull, missing);
  const weekly = weeklyMacd(price);
  if (!weekly) missing.push("Wochen-MACD");
  const onchain = {
    asOf: (mvrvSeries.at(-1) || reserve.at(-1) || {}).d || null,
    mvrv: mvrv == null ? null : { value: mvrv, series: mvrvSeries.slice(-60) },
    realizedPrice: realizedPrice == null ? null : Math.round(realizedPrice),
    price: spot,
    exchangeReserve: reserve.length ? { value: reserve.at(-1).v, change7: changePct(reserve, 7), change30: changePct(reserve, 30), series: reserve.slice(-60) } : null,
    exchangeNet: net.length ? { last: net.at(-1).v, series: net.slice(-30) } : null,
    supplyProfit: supplyProfit ? { value: supplyProfit.value, asOf: supplyProfit.asOf, series: supplyProfit.series } : null,
    supplyLoss: supplyLoss ? { value: supplyLoss.value, asOf: supplyLoss.asOf, series: supplyLoss.series } : null,
    supplyProfitShare: share,
    realizedLoss: realizedLoss ? { value: realizedLoss.value, asOf: realizedLoss.asOf, series: realizedLoss.series } : null,
    ssr: ssrSeries.length ? { value: ssrSeries.at(-1).v, series: ssrSeries.slice(-60) } : null,
    bitfinexLong,
    weekly,
    flash,
    gaps: ONCHAIN_GAPS,
    note: "MVRV, Börsenbestand und Börsenflüsse kommen von Coin Metrics Community. Der realisierte Preis ist Kurs geteilt durch MVRV. Angebot im Gewinn und Verlust sowie realisierte Verluste kommen von bitcoin-data.com. Die Stablecoin-Supply-Ratio teilt die Bitcoin-Marktkapitalisierung durch den Umlauf von USDT und USDC bei DefiLlama. Bitfinex-Longs sind die offene Margin-Position in BTC. Der Wochen-MACD nutzt 12, 26 und 9 auf den Wochenschlüssen. Der letzte Coin-Metrics-Tag kann vorläufig sein.",
  };
  return onchain;
}

export async function loadCryptoBrief({ pull, coins, fear } = {}) {
  if (!pull) return null;
  const missing = [];
  const known = [...(coins || [])];
  if (!known.some((coin) => coin.symbol === "AAVE")) {
    try {
      const extra = await readJson(pull, "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=aave&price_change_percentage=24h,7d,30d");
      const row = Array.isArray(extra) ? extra[0] : null;
      if (row) known.push({
        symbol: "AAVE", name: row.name, price: row.current_price,
        perf1: row.price_change_percentage_24h_in_currency ?? row.price_change_percentage_24h,
        perf7: row.price_change_percentage_7d_in_currency,
        perf30: row.price_change_percentage_30d_in_currency,
      });
    } catch (error) { missing.push("AAVE"); console.warn("AAVE", error.message || error); }
  }
  const breadth = BREADTH.map((symbol) => {
    const coin = known.find((row) => row.symbol === symbol);
    return coin ? { symbol, name: coin.name, price: r2(coin.price), perf1: r2(coin.perf1), perf7: r2(coin.perf7), perf30: r2(coin.perf30) } : null;
  }).filter(Boolean);
  const flows = await loadFlows(pull, missing);
  const liquidations = await loadLiquidations(pull, missing);
  const openInterest = await loadOpenInterest(pull, missing);
  const news = await loadNews(pull, missing);
  const onchain = await loadOnchain(pull, missing);
  return {
    summary: buildBriefText({ breadth, flows, liquidations, openInterest, fear, onchain }),
    breadth, flows, liquidations, openInterest, news, onchain,
    missing,
    note: "ETF-Flüsse in Millionen US-Dollar aus der Tagesdatei von f1ow, abgeglichen mit den gemeldeten Sitzungen. Liquidationen sind OKX-USDT-Swaps, Nominalwert aus Kontraktgröße und Preis, kein vollständiger Markt. Open Interest ist der OKX-Swap in US-Dollar. Nachrichten sind Schlagzeilen mit Quelle und Link. On-Chain-Größen stehen im eigenen Block. Keine Anlageberatung.",
  };
}
