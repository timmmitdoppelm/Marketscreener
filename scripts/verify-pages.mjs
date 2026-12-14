// Prüft die öffentliche GitHub-Pages-URL (data.json frisch, kein DEMO).
// Nutzung: node scripts/verify-pages.mjs
// Optional: PAGES_URL=https://user.github.io/repo MAX_AGE_H=30
import { isExtendedWeek } from "./market-session.mjs";

const URL = (process.env.PAGES_URL || "https://timmmitdoppelm.github.io/Marketscreener").replace(/\/$/, "");
const MAX_AGE_H = Number(process.env.MAX_AGE_H || "30");

function effectiveMaxAgeH() {
  if (process.env.MAX_AGE_H) return MAX_AGE_H;
  return isExtendedWeek() ? 30 : 80;
}

const maxAge = effectiveMaxAgeH();
const endpoint = `${URL}/data.json?t=${Date.now()}`;

const r = await fetch(endpoint, { headers: { "Cache-Control": "no-cache" } });
if (!r.ok) {
  console.error(`FAIL: HTTP ${r.status} für ${endpoint}`);
  process.exit(1);
}
const j = await r.json();
const meta = j.meta || {};
const gen = meta.generated ? new Date(meta.generated) : null;
const hrs = gen && Number.isFinite(+gen) ? (Date.now() - gen) / 36e5 : Infinity;

console.log("URL:", endpoint);
console.log("demo:", !!meta.demo, "| source:", meta.source || "—", "| generated:", meta.generated || "—");
console.log("age_h:", Number.isFinite(hrs) ? hrs.toFixed(2) : "?", "| max_age_h:", maxAge);
console.log("extended_week_23_5:", isExtendedWeek(), "| regime:", j.regime?.state, j.regime?.score);

let fail = false;
if (meta.demo) { console.error("FAIL: öffentliche data.json ist noch DEMO"); fail = true; }
if (!j.regime) { console.error("FAIL: regime fehlt"); fail = true; }
if (!Number.isFinite(hrs) || hrs > maxAge) {
  console.error(`FAIL: Daten zu alt oder ohne Zeitstempel (age_h=${hrs})`);
  fail = true;
}
if (meta.partial) console.warn("WARN: meta.partial=true, failed=", meta.failed);

if (fail) process.exit(1);
console.log("OK: Pages-Daten frisch genug");
