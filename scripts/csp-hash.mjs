// Berechnet den SHA-256-Hash des <style>-Blocks und trägt ihn in die CSP von index.html ein.
// Nach JEDER CSS-Änderung ausführen: node scripts/csp-hash.mjs
import fs from "node:fs"; import crypto from "node:crypto";
const f = "index.html", html = fs.readFileSync(f, "utf8"), css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
if (css == null) { console.error("Kein <style>-Block gefunden"); process.exit(1); }
const hash = "'sha256-" + crypto.createHash("sha256").update(css).digest("base64") + "'";
const out = html.replace(/'sha256-[^']*'/, hash);
if (out !== html) fs.writeFileSync(f, out);
console.log("CSP style-hash:", hash, out !== html ? "(aktualisiert)" : "(unverändert)");
