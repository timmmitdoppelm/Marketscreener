// Fundamentaldaten von Yahoo. Ohne Sitzung bleiben die Felder leer.
const raw = (value) => value && typeof value === "object" && "raw" in value ? value.raw : value;
const num = (value) => {
  const n = Number(raw(value));
  return Number.isFinite(n) ? n : null;
};

export function mockFundamentals(ticker) {
  const seed = [...String(ticker)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return {
    marketCap: 5e9 + (seed % 80) * 1e9,
    trailingPE: 12 + (seed % 30),
    forwardPE: 11 + (seed % 24),
    profitMargin: 0.04 + (seed % 20) / 100,
    revenueGrowth: ((seed % 25) - 5) / 100,
    earningsGrowth: ((seed % 31) - 8) / 100,
    debtToEquity: 20 + (seed % 90),
    grossMargin: 0.2 + (seed % 40) / 100,
  };
}

async function yahooSession(pull) {
  const home = await pull("https://fc.yahoo.com", { "User-Agent": "Mozilla/5.0" });
  const listed = home && home.headers && typeof home.headers.getSetCookie === "function" ? home.headers.getSetCookie() : [];
  const cookie = listed.length ? listed.map((item) => item.split(";")[0]).join("; ") : (home && home.headers && typeof home.headers.get === "function" ? home.headers.get("set-cookie") || "" : "");
  const crumbRes = await pull("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    "User-Agent": "Mozilla/5.0",
    ...(cookie ? { Cookie: cookie } : {}),
  });
  if (!crumbRes || !crumbRes.ok) return null;
  const crumb = String(await crumbRes.text()).trim();
  if (!crumb || crumb.length > 40) return null;
  return { crumb, cookie };
}

export async function loadFundamentals(symbols, { mock = false, pull, pool } = {}) {
  const out = new Map();
  if (mock) {
    for (const symbol of symbols) out.set(symbol, mockFundamentals(symbol));
    return out;
  }
  if (!pull || !symbols.length) return out;
  let session = null;
  try { session = await yahooSession(pull); } catch { session = null; }
  if (!session) {
    console.warn("Yahoo-Fundamentaldaten ohne Sitzung, Felder bleiben leer");
    return out;
  }
  const headers = { "User-Agent": "Mozilla/5.0", ...(session.cookie ? { Cookie: session.cookie } : {}) };
  const load = async (symbol) => {
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=financialData,defaultKeyStatistics,summaryDetail&crumb=${encodeURIComponent(session.crumb)}`;
    try {
      const response = await pull(url, headers);
      if (!response || !response.ok) return;
      const payload = await response.json();
      const result = payload && payload.quoteSummary && payload.quoteSummary.result && payload.quoteSummary.result[0];
      if (!result) return;
      const financial = result.financialData || {};
      const stats = result.defaultKeyStatistics || {};
      const detail = result.summaryDetail || {};
      out.set(symbol, {
        marketCap: num(detail.marketCap) ?? num(stats.marketCap),
        trailingPE: num(detail.trailingPE) ?? num(stats.trailingPE),
        forwardPE: num(detail.forwardPE) ?? num(stats.forwardPE),
        profitMargin: num(financial.profitMargins),
        revenueGrowth: num(financial.revenueGrowth),
        earningsGrowth: num(financial.earningsGrowth),
        debtToEquity: num(financial.debtToEquity),
        grossMargin: num(financial.grossMargins),
      });
    } catch { /* ein fehlender Titel bleibt ohne Fundamentaldaten */ }
  };
  if (pool) await pool(symbols, load, 3);
  else for (const symbol of symbols) await load(symbol);
  console.log(`Fundamentaldaten: ${out.size}/${symbols.length}`);
  return out;
}
