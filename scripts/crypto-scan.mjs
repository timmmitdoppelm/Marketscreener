// Krypto-Screener aus CoinGecko und OKX-Funding. Unlock-Termine hat keine freie Quelle geliefert.
import { loadCryptoBrief, mockBrief } from "./crypto-brief.mjs";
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
  const chart = (start) => Array.from({ length: 30 }, (_, i) => ({ d: `2026-12-${String(i + 1).padStart(2, "0")}`, v: start + i, cap: (start + i) * 1e9, vol: 1e9 + i * 1e7 }));
  const card = (coin, fear) => ({
    id: coin.id, symbol: coin.symbol, name: coin.name, price: coin.price, marketCap: coin.marketCap,
    perf1: coin.perf1, perf7: coin.perf7, perf30: coin.perf30, funding: coin.funding,
    capChange7: 2.4, volChange7: 5.1, flow: "Zufluss", flowPct: 2.4,
    fear: fear.value, fearLabel: fear.label, chart: chart(coin.price),
  });
  const fear = { value: 22, label: "Fear", series: Array.from({ length: 30 }, (_, i) => ({ d: `2026-12-${String(i + 1).padStart(2, "0")}`, v: 20 + (i % 5) })) };
  const desk = {
    dominanceBtc: 55, dominanceEth: 12, totalCap: 2e12, capExBtc: 9e11, capExBtcEth: 6.6e11,
    capChange24: -1.2, volChange24: 3.4, fear,
    stables: { cap: 1.6e11, change7: 0.8, note: "USDT und USDC" },
    charts: { dominance: chart(55), capExBtc: chart(900), fear: fear.series },
    assets: [card(coins[0], fear), card(coins[1], fear), ...coins.slice(2, 12).map((coin) => card(coin, fear))],
    note: "MOCK",
    brief: mockBrief(),
  };
  return { asOf: "mock", dominanceBtc: 55, dominanceEth: 12, totalCap: 2e12, coins, unlocks: null, unlockNote: "MOCK", desk };
}

const STABLES = new Set(["USDT", "USDC", "USDS", "DAI", "FDUSD", "USDE", "USD1", "PYUSD", "TUSD", "USDD", "BUSD", "EURC"]);

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function pctChange(now, prev) {
  if (!Number.isFinite(now) || !Number.isFinite(prev) || prev === 0) return null;
  return (now / prev - 1) * 100;
}

function flowOf(capChange7, volChange7) {
  if (capChange7 == null) return { flow: "unklar", flowPct: null };
  if (capChange7 >= 2 && (volChange7 == null || volChange7 >= 0)) return { flow: "Zufluss", flowPct: capChange7 };
  if (capChange7 <= -2) return { flow: "Abfluss", flowPct: capChange7 };
  return { flow: "ausgeglichen", flowPct: capChange7 };
}

function seriesFromChart(payload) {
  const prices = payload && Array.isArray(payload.prices) ? payload.prices : [];
  const caps = payload && Array.isArray(payload.market_caps) ? payload.market_caps : [];
  const vols = payload && Array.isArray(payload.total_volumes) ? payload.total_volumes : [];
  return prices.map((point, i) => {
    const d = new Date(point[0]).toISOString().slice(0, 10);
    return { d, v: point[1], cap: caps[i] ? caps[i][1] : null, vol: vols[i] ? vols[i][1] : null };
  }).filter((row) => Number.isFinite(row.v));
}

async function chartOf(pull, id) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const payload = await readJson(pull, `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=30&interval=daily`);
      const rows = seriesFromChart(payload);
      if (rows.length >= 8) return rows;
    } catch (error) {
      if (attempt === 1) console.warn("Krypto-Chart", id, error.message || error);
    }
    await sleep(8000);
  }
  return [];
}

function change7(rows, key) {
  if (!rows || rows.length < 8) return null;
  return pctChange(rows.at(-1)[key], rows.at(-8)[key]);
}

async function loadDesk({ pull, markets, global, coins, dominanceBtc, totalCap }) {
  const data = global && global.data ? global.data : {};
  const dominanceEth = data.market_cap_percentage ? r2(data.market_cap_percentage.eth, 2) : null;
  const capExBtc = Number.isFinite(totalCap) && dominanceBtc != null ? Math.round(totalCap * (1 - dominanceBtc / 100)) : null;
  const capExBtcEth = Number.isFinite(totalCap) && dominanceBtc != null && dominanceEth != null ? Math.round(totalCap * (1 - (dominanceBtc + dominanceEth) / 100)) : null;
  let fear = { value: null, label: "—", series: [] };
  try {
    const payload = await readJson(pull, "https://api.alternative.me/fng/?limit=90");
    const rows = Array.isArray(payload && payload.data) ? payload.data : [];
    fear = {
      value: rows[0] ? parseInt(rows[0].value, 10) : null,
      label: rows[0] ? rows[0].value_classification : "—",
      series: rows.slice().reverse().map((row) => ({ d: new Date(Number(row.timestamp) * 1000).toISOString().slice(0, 10), v: parseInt(row.value, 10) })).filter((row) => Number.isFinite(row.v)),
    };
  } catch (error) { console.warn("Fear and Greed:", error.message || error); }

  const alts = coins.filter((coin) => coin.symbol !== "BTC" && coin.symbol !== "ETH" && !STABLES.has(coin.symbol) && !/heloc/i.test(coin.name || "") && !(coin.price > 0.95 && coin.price < 1.05)).slice(0, 10);
  const wanted = [coins.find((coin) => coin.symbol === "BTC"), coins.find((coin) => coin.symbol === "ETH"), ...alts].filter(Boolean);
  const charts = new Map();
  for (const coin of wanted) {
    charts.set(coin.id, await chartOf(pull, coin.id));
    await sleep(6500);
  }
  const stableCharts = [];
  for (const id of ["tether", "usd-coin"]) {
    stableCharts.push(await chartOf(pull, id));
    await sleep(6500);
  }
  const stableNow = stableCharts.reduce((sum, rows) => sum + (rows.at(-1)?.cap || 0), 0);
  const stablePrev = stableCharts.reduce((sum, rows) => sum + (rows.length >= 8 ? rows.at(-8).cap || 0 : 0), 0);

  const assets = wanted.map((coin) => {
    const rows = charts.get(coin.id) || [];
    const capChange7 = change7(rows, "cap");
    const volChange7 = change7(rows, "vol");
    return {
      id: coin.id, symbol: coin.symbol, name: coin.name, price: coin.price, marketCap: coin.marketCap,
      perf1: coin.perf1, perf7: coin.perf7, perf30: coin.perf30, funding: coin.funding,
      capChange7: r2(capChange7, 1), volChange7: r2(volChange7, 1),
      ...flowOf(capChange7, volChange7),
      fear: fear.value, fearLabel: fear.label,
      chart: rows.map((row) => ({ d: row.d, v: r2(row.v, row.v >= 100 ? 2 : 4) })),
    };
  });

  const btcRows = charts.get("bitcoin") || [];
  const dominance = [];
  const capEx = [];
  if (btcRows.length) {
    const others = wanted.filter((coin) => coin.symbol !== "BTC").map((coin) => charts.get(coin.id) || []);
    btcRows.forEach((row, i) => {
      const btcCap = row.cap;
      let rest = 0, known = Number.isFinite(btcCap);
      for (const series of others) {
        const point = series[i];
        if (!point || !Number.isFinite(point.cap)) known = false;
        else rest += point.cap;
      }
      if (!known || btcCap + rest <= 0) return;
      dominance.push({ d: row.d, v: r2(btcCap / (btcCap + rest) * 100, 2) });
      capEx.push({ d: row.d, v: Math.round(rest) });
    });
  }

  return {
    dominanceBtc, dominanceEth,
    totalCap: Number.isFinite(totalCap) ? Math.round(totalCap) : null,
    capExBtc, capExBtcEth,
    capChange24: r2(data.market_cap_change_percentage_24h_usd, 2),
    volChange24: r2(data.volume_change_percentage_24h_usd, 2),
    fear,
    stables: {
      cap: stableNow > 0 ? Math.round(stableNow) : null,
      change7: r2(pctChange(stableNow, stablePrev), 2),
      note: "Summe aus USDT und USDC. Die Änderung der Marktkapitalisierung ist eine Bilanznähe, kein Börsenfluss.",
    },
    charts: { dominance, capExBtc: capEx, fear: fear.series },
    assets,
    note: "Fear and Greed kommt von alternative.me und gilt für den Kryptomarkt, nicht für den einzelnen Coin. Zufluss und Abfluss sind die Änderung der Marktkapitalisierung über 7 Tage, ergänzt um die Volumenänderung. Die Dominanzreihe ist eine Näherung aus BTC, ETH, den Top-10-Altcoins und den beiden Stablecoins, weil die freie Gesamtreihe nicht geliefert wurde.",
  };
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
    const desk = await loadDesk({ pull, markets, global, coins, dominanceBtc, totalCap });
    desk.brief = await loadCryptoBrief({ pull, coins, fear: desk.fear });
    return {
      asOf: new Date().toISOString(),
      dominanceBtc,
      dominanceEth: global && global.data && global.data.market_cap_percentage ? r2(global.data.market_cap_percentage.eth, 2) : null,
      totalCap: Number.isFinite(totalCap) ? Math.round(totalCap) : null,
      coins,
      unlocks: null,
      unlockNote: "Für Token-Unlocks gibt es keine freie Quelle. Umlauf und Gesamtmenge stehen als Verdünnungshinweis.",
      desk,
    };
  } catch (error) {
    console.warn("Krypto-Screener nicht geladen:", error && error.message ? error.message : error);
    return null;
  }
}
