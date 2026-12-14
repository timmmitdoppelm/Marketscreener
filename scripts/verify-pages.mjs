// Prüft die öffentliche GitHub-Pages-URL (data.json frisch, kein DEMO).
// Nutzung: node scripts/verify-pages.mjs
// Optional: PAGES_URL=https://user.github.io/repo MAX_AGE_H=30
const URL = (process.env.PAGES_URL || "https://timmmitdoppelm.github.io/Marketscreener").replace(/\/$/, "");
const MAX_AGE_H = Number(process.env.MAX_AGE_H || "30");

function nyYmd(d = new Date()) {
  const pt = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
    }).formatToParts(d).map((p) => [p.type, p.value])
  );
  const day = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[pt.weekday];
  return { ymd: `${pt.year}-${pt.month}-${pt.day}`, day };
}

// US-Marktfeiertage (NYSE), erweiterbar
const HOL = new Set([
  "2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-04-02",
  "2027-05-31", "2027-06-19", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);

function isTradingDay(d = new Date()) {
  const { ymd, day } = nyYmd(d);
  return day >= 1 && day <= 5 && !HOL.has(ymd);
}

// Am Wochenende/Feiertag sind freitägliche Daten ok → höhere Toleranz
function effectiveMaxAgeH() {
  if (process.env.MAX_AGE_H) return MAX_AGE_H;
  return isTradingDay() ? 30 : 80;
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
console.log("trading_day_ny:", isTradingDay(), "| regime:", j.regime?.state, j.regime?.score);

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
