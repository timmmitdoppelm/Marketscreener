// Ein Probe-Abruf je Indexsymbol. Der Schlüssel wird nicht ausgegeben.
const KEY = process.env.TWELVE_DATA_KEY || "";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const INDICES = [
  ["^GSPC", "SPX", ""],
  ["^IXIC", "IXIC", ""],
  ["^NDX", "NDX", "&exchange=NASDAQ"],
  ["^DJI", "DJI", ""],
  ["^RUT", "RUT", ""],
  ["^GDAXI", "DAX", ""],
  ["^FCHI", "CAC", ""],
  ["^FTSE", "UKX", ""],
  ["^N225", "NI225", ""],
  ["^HSI", "HSI", ""],
  ["^VIX", "VIX", ""],
];

function scrub(value) {
  let text = String(value ?? "");
  if (KEY) {
    text = text.split(KEY).join("***");
    text = text.split(encodeURIComponent(KEY)).join("***");
  }
  return text.replace(/apikey=[^&\s"']+/gi, "apikey=***");
}

console.log(`TWELVE_DATA_KEY gesetzt: ${KEY ? "ja" : "nein"}`);
if (!KEY) process.exit(0);

for (const [yahoo, symbol, exchange] of INDICES) {
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=3${exchange}&apikey=${encodeURIComponent(KEY)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    const values = body && Array.isArray(body.values) ? body.values : [];
    const last = values[0];
    console.log(`${yahoo} ${symbol}: HTTP ${response.status} status=${scrub(body && body.status)} code=${scrub(body && body.code)} message=${scrub(body && body.message)} kerzen=${values.length} letzter=${last ? `${scrub(last.datetime)} ${scrub(last.close)}` : ""}`);
  } catch (error) {
    console.log(`${yahoo} ${symbol}: Abruf fehlgeschlagen ${scrub(error && error.message)}`);
  }
  await sleep(8000);
}
