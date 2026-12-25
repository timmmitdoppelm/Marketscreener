// Einmalige Prüfung: liefert der Twelve-Tarif SPX und NDX, und ist Stooq erreichbar?
// Der Schlüssel steht nur in der Umgebung und wird nicht ausgegeben.
const KEY = process.env.TWELVE_DATA_KEY || "";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function scrub(value) {
  let text = String(value ?? "");
  if (KEY) {
    text = text.split(KEY).join("***");
    text = text.split(encodeURIComponent(KEY)).join("***");
  }
  return text.replace(/apikey=[^&\s"']+/gi, "apikey=***");
}

console.log(`TWELVE_DATA_KEY gesetzt: ${KEY ? "ja" : "nein"}`);

async function probeTwelve(label, query) {
  if (!KEY) {
    console.log(`${label}: übersprungen, kein Schlüssel`);
    return;
  }
  const url = `https://api.twelvedata.com/time_series?${query}&interval=1day&outputsize=3&apikey=${encodeURIComponent(KEY)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    const values = body && Array.isArray(body.values) ? body.values : [];
    const last = values[0];
    const exchange = body && body.meta && body.meta.exchange ? body.meta.exchange : "";
    const symbol = body && body.meta && body.meta.symbol ? body.meta.symbol : "";
    console.log(`${label}: HTTP ${response.status} status=${scrub(body && body.status)} code=${scrub(body && body.code)} message=${scrub(body && body.message)} symbol=${scrub(symbol)} börse=${scrub(exchange)} kerzen=${values.length} letzter=${last ? `${scrub(last.datetime)} ${scrub(last.close)}` : ""}`);
  } catch (error) {
    console.log(`${label}: Abruf fehlgeschlagen ${scrub(error && error.message)}`);
  }
}

async function probeStooq(symbol) {
  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(symbol)}&i=d`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0" } });
    const text = await response.text();
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    console.log(`Stooq ${symbol}: HTTP ${response.status} zeilen=${lines.length} kopf=${scrub(lines[0] || "")} letzte=${scrub(lines.at(-1) || "")}`);
  } catch (error) {
    console.log(`Stooq ${symbol}: nicht erreichbar ${scrub(error && error.name)} ${scrub(error && error.message)}`);
  }
}

await probeTwelve("SPX", "symbol=SPX");
await sleep(KEY ? 8000 : 0);
await probeTwelve("NDX NASDAQ", "symbol=NDX&exchange=NASDAQ");
await probeStooq("^spx");
await probeStooq("^ndx");
