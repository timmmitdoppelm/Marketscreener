// Ein Probe-Abruf je verbliebenem Twelve-Symbol. Der Schlüssel wird nicht ausgegeben.
const KEY = process.env.TWELVE_DATA_KEY || "";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SYMBOLS = ["ES", "NQ", "XAU/USD", "XAG/USD", "WTI/USD", "EUR/USD", "QQQ"];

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

for (const symbol of SYMBOLS) {
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=3&apikey=${encodeURIComponent(KEY)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    const values = body && Array.isArray(body.values) ? body.values : [];
    const last = values[0];
    const meta = (body && body.meta) || {};
    console.log(`${symbol}: HTTP ${response.status} status=${scrub(body && body.status)} code=${scrub(body && body.code)} message=${scrub(body && body.message)} meta.symbol=${scrub(meta.symbol)} meta.exchange=${scrub(meta.exchange)} meta.currency=${scrub(meta.currency)} letzter=${last ? `${scrub(last.datetime)} ${scrub(last.close)}` : ""}`);
  } catch (error) {
    console.log(`${symbol}: Abruf fehlgeschlagen ${scrub(error && error.message)}`);
  }
  await sleep(8000);
}
