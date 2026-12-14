// Node-Smoke ohne Abhängigkeiten: npm test  (MOCK-Build, Schema, CSP-/HTML-Checks)
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import crypto from "node:crypto"; import os from "node:os"; import path from "node:path";
import { validate } from "./schema.mjs";
const fail = (m) => { console.error("FAIL:", m); process.exit(1); };
const tmp = path.join(os.tmpdir(), "pulse-smoke.json"); fs.rmSync(tmp, { force: true });
execFileSync("node", ["scripts/build-data.mjs"], { env: { ...process.env, MOCK: "1", OUT: tmp }, stdio: "inherit" });
const d = JSON.parse(fs.readFileSync(tmp, "utf8")), errs = validate(d); if (errs.length) fail("Schema: " + errs.join("; "));
if (!Number.isFinite(d.regime.score)) fail("regime.score fehlt");
for (const k of ["narratives", "opportunities", "screener"]) if (!Array.isArray(d[k])) fail(k + " kein Array");
if (!d.martin || !d.martin.etfs.length || !d.martin.mega.length) fail("martin-Board leer");
if (typeof d.meta.partial !== "boolean") fail("meta.partial fehlt");
const html = fs.readFileSync("index.html", "utf8"), app = fs.readFileSync("app.js", "utf8");
if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) fail("Inline-<script> in index.html (CSP)");
if (/\son[a-z]+\s*=\s*"/.test(html)) fail("Inline-Eventhandler in index.html (CSP)");
if (/\beval\(|new Function\(|document\.write\(/.test(app)) fail("eval/new Function/document.write in app.js");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1], hash = "sha256-" + crypto.createHash("sha256").update(css).digest("base64");
if (!html.includes(`'${hash}'`)) fail("CSP-Hash veraltet → node scripts/csp-hash.mjs");
const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
if (/script-src[^;]*unsafe-inline/.test(csp) || /style-src 'self'[^;]*unsafe-inline/.test(csp)) fail("unsafe-inline in script-src/style-src");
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
