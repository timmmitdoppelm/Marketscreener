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

export function buildBriefText({ breadth, flows, liquidations, openInterest, fear }) {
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
  parts.push("Fondsflüsse, erzwungene Schließungen und der Kassakurs sind getrennte Größen. Keine Anlageberatung.");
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
  return {
    summary: buildBriefText({ breadth, flows, liquidations, openInterest, fear }),
    breadth, flows, liquidations, openInterest, news,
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
  return {
    summary: buildBriefText({ breadth, flows, liquidations, openInterest, fear }),
    breadth, flows, liquidations, openInterest, news,
    missing,
    note: "ETF-Flüsse in Millionen US-Dollar aus der Tagesdatei von f1ow, abgeglichen mit den gemeldeten Sitzungen. Liquidationen sind OKX-USDT-Swaps, Nominalwert aus Kontraktgröße und Preis, kein vollständiger Markt. Open Interest ist der OKX-Swap in US-Dollar. Nachrichten sind Schlagzeilen mit Quelle und Link. Keine Anlageberatung.",
  };
}
