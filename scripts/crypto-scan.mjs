// Krypto-Screener aus CoinGecko und OKX-Funding. Unlock-Termine hat keine freie Quelle geliefert.
const r2 = (value, digits = 2) => value == null || !Number.isFinite(+value) ? null : +(+value).toFixed(digits);

function trendOf(row) {
  const month = row.perf30;
  const week = row.perf7;
  if (month == null || week == null) return "unklar";
  if (month > 0 && week > 0) return "aufwärts";
  if (month < 0 && week < 0) return "abwärts";
  return "seitwärts";
}

export function mockCrypto() {
  const coins = Array.from({ length: 40 }, (_, i) => {
    const symbol = i === 0 ? "BTC" : i === 1 ? "ETH" : i === 2 ? "SOL" : "C" + String(i + 1).padStart(2, "0");
    const perf7 = 4 - i * 0.2;
    return {
      id: symbol.toLowerCase(), symbol, name: symbol, price: 1000 / (i + 1), marketCap: 1e12 / (i + 1),
      dominance: i === 0 ? 55 : +(8 / (i + 1)).toFixed(2),
      perf1: 0.4 - i * 0.05, perf7, perf30: 8 - i * 0.3, vsBtc7: i === 0 ? 0 : +(perf7 - 4).toFixed(2),
      funding: 0.0001, trend: perf7 > 0 ? "aufwärts" : "abwärts", circulating: 19e6, total: 21e6,
    };
  });
  return { asOf: "mock", dominanceBtc: 55, coins, unlocks: null, unlockNote: "MOCK" };
}

async function readJson(pull, url) {
  const response = await pull(url, { Accept: "application/json", "User-Agent": "Mozilla/5.0" });
  if (!response || !response.ok) throw new Error("HTTP " + (response && response.status));
  return response.json();
}

async function fundingOf(pull, symbol) {
  try {
    const payload = await readJson(pull, `https://www.okx.com/api/v5/public/funding-rate?instId=${encodeURIComponent(symbol)}-USDT-SWAP`);
    const rate = payload && payload.data && payload.data[0] && Number(payload.data[0].fundingRate);
    return Number.isFinite(rate) ? rate : null;
  } catch { return null; }
}

export async function loadCryptoScan({ mock = false, pull, pool } = {}) {
  if (mock) return mockCrypto();
  if (!pull) return null;
  try {
    const [markets, global] = await Promise.all([
      readJson(pull, "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=40&page=1&price_change_percentage=24h,7d,30d"),
      readJson(pull, "https://api.coingecko.com/api/v3/global"),
    ]);
    if (!Array.isArray(markets) || !markets.length) throw new Error("keine Coin-Liste");
    const dominanceBtc = global && global.data && global.data.market_cap_percentage ? r2(global.data.market_cap_percentage.btc, 2) : null;
    const totalCap = global && global.data && global.data.total_market_cap ? global.data.total_market_cap.usd : null;
    const btc = markets.find((row) => row.id === "bitcoin");
    const btc7 = btc && Number.isFinite(btc.price_change_percentage_7d_in_currency) ? btc.price_change_percentage_7d_in_currency : null;
    const fundings = new Map();
    const symbols = markets.map((row) => String(row.symbol || "").toUpperCase()).filter(Boolean);
    const load = async (symbol) => { fundings.set(symbol, await fundingOf(pull, symbol)); };
    if (pool) await pool(symbols, load, 4);
    else for (const symbol of symbols) await load(symbol);
    const coins = markets.map((row) => {
      const symbol = String(row.symbol || "").toUpperCase();
      const perf7 = Number.isFinite(row.price_change_percentage_7d_in_currency) ? row.price_change_percentage_7d_in_currency : null;
      const item = {
        id: row.id,
        symbol,
        name: row.name,
        price: r2(row.current_price, row.current_price >= 100 ? 2 : 4),
        marketCap: Number.isFinite(row.market_cap) ? Math.round(row.market_cap) : null,
        dominance: totalCap > 0 && row.market_cap > 0 ? r2(row.market_cap / totalCap * 100, 2) : null,
        perf1: r2(row.price_change_percentage_24h_in_currency ?? row.price_change_percentage_24h, 2),
        perf7: r2(perf7, 2),
        perf30: r2(row.price_change_percentage_30d_in_currency, 2),
        vsBtc7: perf7 != null && btc7 != null ? r2(perf7 - btc7, 2) : null,
        funding: fundings.has(symbol) ? fundings.get(symbol) : null,
        circulating: Number.isFinite(row.circulating_supply) ? row.circulating_supply : null,
        total: Number.isFinite(row.total_supply) ? row.total_supply : null,
      };
      item.trend = trendOf(item);
      return item;
    });
    return {
      asOf: new Date().toISOString(),
      dominanceBtc,
      coins,
      unlocks: null,
      unlockNote: "Für Token-Unlocks gibt es keine freie Quelle. Umlauf und Gesamtmenge stehen als Verdünnungshinweis.",
    };
  } catch (error) {
    console.warn("Krypto-Screener nicht geladen:", error && error.message ? error.message : error);
    return null;
  }
}
