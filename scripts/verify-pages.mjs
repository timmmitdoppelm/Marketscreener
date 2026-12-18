// Prüft data.json auf GitHub Pages: Datenalter oder exakter SHA-256 nach Deploy.
// Optional: PAGES_URL=https://user.github.io/repo MAX_AGE_H=30 EXPECTED_DATA_SHA256=…
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { isExtendedWeek } from "./market-session.mjs";
import { validate } from "./schema.mjs";

const base = (process.env.PAGES_URL || "https://timmmitdoppelm.github.io/Marketscreener").replace(/\/+$/, "");
const expected = process.env.EXPECTED_DATA_SHA256;
const tradingWeek = isExtendedWeek();
const maxAge = Number(process.env.MAX_AGE_H || (tradingWeek ? 30 : 80));

async function check(attempt) {
  const endpoint = `${base}/data.json?t=${Date.now()}-${attempt}`;
  const response = await fetch(endpoint, {
    headers: { "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} für ${endpoint}`);

  const body = Buffer.from(await response.arrayBuffer());
  if (expected) {
    const digest = createHash("sha256").update(body).digest("hex");
    if (digest !== expected) throw new Error(`CDN liefert SHA-256 ${digest}, erwartet ${expected}`);
  }
  const data = JSON.parse(body.toString("utf8"));
  const errors = validate(data);
  if (errors.length) throw new Error(`data.json ungültig: ${errors.join("; ")}`);
  const { meta, regime } = data;
  const hours = (Date.now() - Date.parse(meta.generated)) / 36e5;
  if (meta.demo) throw new Error("öffentliche data.json ist noch DEMO");
  if (!Number.isFinite(hours)) throw new Error("kein gültiger Zeitstempel in data.json");
  if (!expected && hours > maxAge) {
    throw new Error(`Daten zu alt (${hours.toFixed(2)}h, max. ${maxAge}h)`);
  }
  console.log("URL:", endpoint);
  console.log("source:", meta.source || "—", "| generated:", meta.generated, "| age_h:", hours.toFixed(2));
  console.log("extended_week_23_5:", tradingWeek, "| regime:", regime.state, regime.score);
  if (meta.partial) console.warn("WARN: meta.partial=true, failed=", meta.failed);
  if ((meta.quoteMiss || 0) > 0 || (meta.quoteFallback || 0) > 0 || (meta.sectionFallback || 0) > 0) {
    console.warn(`WARN: Futures quoteExtra=${meta.quoteExtra ?? "—"} quoteMiss=${meta.quoteMiss ?? "—"} quoteFallback=${meta.quoteFallback ?? "—"} quoteRoll=${meta.quoteRoll ?? 0} sectionFallback=${meta.sectionFallback ?? 0}`);
  } else if ((meta.quoteRoll || 0) > 0) {
    console.log(`INFO: quoteRoll=${meta.quoteRoll} (Roll oder offene Sitzung, kein Fallback)`);
  }
  console.log(expected ? "OK: data.json stimmt mit dem Pages-Artefakt überein" : "OK: Pages-Daten frisch genug");
}

if (expected !== undefined && !/^[a-f0-9]{64}$/.test(expected)) {
  console.error("FAIL: EXPECTED_DATA_SHA256 muss ein SHA-256-Hexwert sein");
  process.exitCode = 1;
} else if (!expected && (!Number.isFinite(maxAge) || maxAge <= 0)) {
  console.error("FAIL: MAX_AGE_H muss eine positive Zahl sein");
  process.exitCode = 1;
} else {
  const attempts = expected ? 8 : 1;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await check(attempt);
      break;
    } catch (error) {
      if (attempt === attempts) {
        console.error(`FAIL: ${error.message}`);
        process.exitCode = 1;
      } else {
        console.warn(`Versuch ${attempt}/${attempts}: ${error.message}`);
        await delay(8_000);
      }
    }
  }
}
