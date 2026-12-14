// Node-Smoke ohne Abhängigkeiten: npm test  (MOCK-Build, Schema, CSP-/HTML-Checks)
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import crypto from "node:crypto"; import os from "node:os"; import path from "node:path";
import assert from "node:assert/strict";
import { validate } from "./schema.mjs";
import { HOL, isExtendedWeek, nyYmd } from "./market-session.mjs";
const fail = (m) => { console.error("FAIL:", m); process.exit(1); };
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-smoke-")), tmp = path.join(tempDir, "data.json");
let d;
try {
  execFileSync("node", ["scripts/build-data.mjs"], { env: { ...process.env, MOCK: "1", OUT: tmp }, stdio: "inherit" });
  d = JSON.parse(fs.readFileSync(tmp, "utf8"));
} finally { fs.rmSync(tempDir, { recursive: true, force: true }); }
const errs = validate(d); if (errs.length) fail("Schema: " + errs.join("; "));
if (!Number.isFinite(d.regime.score)) fail("regime.score fehlt");
{
  const scored = (d.regime.components || []).filter((c) => c.name !== "ETF-Breadth");
  const avg = Math.round(scored.reduce((s, c) => s + c.value, 0) / scored.length);
  if (d.regime.score !== avg) fail(`Regime-Score ${d.regime.score} zählt ETF-Breadth doppelt (erwartet ${avg})`);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(nyYmd())) fail("NY-Datum ist kein YYYY-MM-DD");
if (isExtendedWeek(new Date("2026-12-19T17:00:00Z"))) fail("Samstag darf nicht als Handel gelten");
if (!isExtendedWeek(new Date("2026-12-18T20:00:00Z"))) fail("Freitag 15:00 ET sollte offen sein");
if (isExtendedWeek(new Date("2026-12-19T01:30:00Z"))) fail("Freitag 20:30 ET muss zu sein");
if (isExtendedWeek(new Date("2026-12-20T16:00:00Z"))) fail("Sonntagvormittag muss zu sein");
if (!isExtendedWeek(new Date("2026-12-21T02:30:00Z"))) fail("Sonntag 21:30 ET Overnight muss offen sein");
if (isExtendedWeek(new Date("2026-12-25T15:00:00-05:00"))) fail("Weihnachten muss zu sein");
if (!isExtendedWeek(new Date("2026-12-17T20:30:00-05:00"))) fail("Pause Do 20:30 ET bleibt Handelswoche");
for (const k of ["narratives", "opportunities", "screener"]) if (!Array.isArray(d[k])) fail(k + " kein Array");
if (!d.martin || !d.martin.etfs.length || !d.martin.mega.length) fail("martin-Board leer");
if (typeof d.meta.partial !== "boolean") fail("meta.partial fehlt");
if (!Array.isArray(d.history) || d.history.length < 60) fail("history zu kurz: " + (d.history && d.history.length));
{
  const dates = d.history.map((h) => h.date);
  if (dates.some((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x))) fail("history-Datum ungültig");
  if (dates.some((x, i) => i && x <= dates[i - 1])) fail("history nicht streng sortiert");
  if (dates.at(-1) !== nyYmd()) fail("letzter history-Punkt ist nicht heute (NY): " + dates.at(-1));
  if (d.history.some((h) => !Number.isFinite(h.regime) || h.regime < 0 || h.regime > 100)) fail("history regime außerhalb 0–100");
  assert.equal(d.history.at(-1).source, "live");
  assert.equal(d.history.at(-1).health, d.health.score);
  assert.equal(d.history[0].source, "backfill");
  assert.equal(d.history[0].health, null, "Fehlende SMA200 ist kein Negativsignal");
  assert.ok(d.history.slice(0, -1).some((h) => Number.isFinite(h.health)), "1y reicht für jüngere Nachrechnungen");
}
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-history-"));
  const output = path.join(dir, "data.json"), requests = path.join(dir, "requests");
  const legacy = { date: "2026-09-01", source: "backfill", regime: 51, health: null, state: "SELEKTIV", breadth: 46, etfBreadth: 37, topTheme: "Biotech", topThemeStr: 94 };
  const unknown = { ...legacy, date: "2026-09-02", health: 99 };
  delete unknown.source;
  const knownLive = { ...legacy, date: "2026-09-03", source: "live" };
  const complete = { ...legacy, date: "2026-09-04", health: 0 };
  const archived = { date: "2026-12-14", regime: 28, health: 11, state: "RISK OFF", breadth: 29, etfBreadth: 12, topTheme: "Biotech", topThemeStr: 88 };
  const seed = { history: [legacy, unknown, knownLive, complete, archived] };
  const run = (coverage, previous) => {
    fs.writeFileSync(output, JSON.stringify(previous)); fs.writeFileSync(requests, "");
    execFileSync(process.execPath, ["--import", path.resolve("tests/history-provider-mock.mjs"), path.resolve("scripts/build-data.mjs")], {
      cwd: dir, env: { ...process.env, MOCK: "0", OUT: output, TWELVE_DATA_KEY: "mock", FINNHUB_KEY: "", HISTORY_COVERAGE: coverage, HISTORY_REQUESTS: requests }
    });
    const data = JSON.parse(fs.readFileSync(output, "utf8"));
    assert.deepEqual(validate(data), []);
    return { data, calls: fs.readFileSync(requests, "utf8").trim().split("\n"), on: (date) => data.history.find((h) => h.date === date) };
  };
  try {
    const stocks = Array.from({ length: 12 }, (_, i) => `S${String(i + 1).padStart(2, "0")}`);
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ themes: { X: stocks }, mega: [], etfThemes: {}, regimeEtfs: [] }));
    const full = run("full", seed);
    assert.equal(full.data.history.length, 90);
    assert.deepEqual(full.on(legacy.date), { ...legacy, health: 100, healthBreadth: { sma50: 11, sma200: 11, total: 12 } });
    assert.deepEqual(full.on(unknown.date), unknown, "Unmarkierte Werte bleiben stehen");
    assert.deepEqual(full.on(knownLive.date), knownLive, "Keine Nachrechnung eines Live-Punkts, auch ohne Health");
    assert.deepEqual(full.on(complete.date), complete, "Keine Nachrechnung eines abgeschlossenen Backfills, auch bei Health 0");
    assert.deepEqual(full.on(archived.date), archived, "Live-Punkt bleibt auch ohne entsprechende QQQ-Kerze erhalten");
    assert.equal(full.calls.filter((c) => c === "yahoo QQQ long").length, 1);
    assert.ok(full.calls.includes("twelve QQQ long"), "Kurze Yahoo-Antwort löst Twelve-Warmup aus");
    assert.ok(full.calls.includes("yahoo S02 long"));
    assert.ok(!full.calls.includes("twelve S02 long"), "Gesättigter Yahoo-Warmup braucht keinen Fallback");

    const partial = run("partial", seed);
    assert.deepEqual(partial.on(legacy.date), { ...legacy, health: null, healthBreadth: { sma50: 11, sma200: 8, total: 12 } });
    assert.ok(partial.calls.includes("twelve S10 long"));
    assert.deepEqual(partial.data.health, full.data.health, "Warmup ändert keine 1y-Live-Metrik");
    assert.deepEqual(partial.data.regime, full.data.regime);
    assert.deepEqual(partial.data.meta.providers, full.data.meta.providers, "Warmup ist kein Live-Provider-Abruf");
    assert.equal(partial.data.meta.partial, false, "Warmup-Lücken werden in der Historie ausgewiesen");
    const noQQQ = run("no-qqq", seed);
    assert.equal(noQQQ.on(legacy.date).health, null, "Ohne QQQ-SMA200 kein historischer Health-Score");
    assert.ok(!noQQQ.calls.includes("yahoo S02 long"), "Kein unnötiger Aktien-Warmup für Tage ohne QQQ-Abdeckung");
    assert.equal(run("full", partial.data).on(legacy.date).health, 100, "Fehlende Backfill-Werte können nachträglich vervollständigt werden");
    assert.ok(!run("full", full.data).calls.some((c) => c.endsWith(" long")), "Vollständige Historie braucht keinen weiteren Warmup");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
if (!Array.isArray(d.universe) || !d.universe.length || d.universe.some((u) => u.price == null || u.d1 == null)) fail("universe-Kurse fehlen");
const html = fs.readFileSync("index.html", "utf8"), app = fs.readFileSync("app.js", "utf8");
{
  const holJs = [...app.match(/const HOL = \[([\s\S]*?)\];/)[1].matchAll(/"(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
  if (holJs.join() !== [...HOL].join()) fail("Feiertage in app.js und scripts/market-session.mjs weichen ab");
}
if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) fail("Inline-<script> in index.html (CSP)");
if (/\son[a-z]+\s*=\s*"/.test(html)) fail("Inline-Eventhandler in index.html (CSP)");
if (/\beval\(|new Function\(|document\.write\(/.test(app)) fail("eval/new Function/document.write in app.js");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1], hash = "sha256-" + crypto.createHash("sha256").update(css).digest("base64");
if (!html.includes(`'${hash}'`)) fail("CSP-Hash veraltet → node scripts/csp-hash.mjs");
const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
if (/script-src[^;]*unsafe-inline/.test(csp) || /style-src 'self'[^;]*unsafe-inline/.test(csp)) fail("unsafe-inline in script-src/style-src");
if (!csp.includes("script-src 'self';") || /script-src 'self' https/.test(csp)) fail("script-src muss nur self sein");
if (/corsproxy|allorigins|tv\.js|s3\.tradingview/.test(app + "\n" + html)) fail("Proxy oder tv.js noch referenziert");
for (const f of ["manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js"]) if (!fs.existsSync(f)) fail("Datei fehlt: " + f);
// Fehlerpfad: zu kleines Universum → Exit ≠ 0, vorhandene data.json bleibt unverändert
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-fail-")), out = path.join(dir, "data.json"), keep = '{"meta":{"keep":true}}';
  fs.writeFileSync(out, keep); fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ themes: { X: ["AAA", "BBB"] }, mega: [] }));
  let code = 0; try { execFileSync("node", [path.resolve("scripts/build-data.mjs")], { cwd: dir, env: { ...process.env, MOCK: "1", OUT: out }, stdio: "ignore" }); } catch (e) { code = e.status; }
  if (code !== 1) fail("Build mit zu kleinem Universum muss mit Exit 1 abbrechen (war " + code + ")");
  if (fs.readFileSync(out, "utf8") !== keep) fail("data.json wurde trotz Validierungsfehler überschrieben");
}
console.log("SMOKE OK – regime", d.regime.score, d.regime.state, "| universe", d.meta.universe, "| css", hash.slice(0, 18) + "…");
