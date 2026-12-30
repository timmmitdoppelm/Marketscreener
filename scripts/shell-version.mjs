// Die Service-Worker-Version ist der Hash der Shell. Nach einer Änderung an
// index.html, app.js, chat.js, dem Manifest oder den Icons: node scripts/shell-version.mjs
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TEXT = ["index.html", "app.js", "chat.js", "manifest.webmanifest", "playbooks.css", "playbooks.js", "playbook-martin.html", "playbook-qulla.html", "playbook-gcr.html"];
const BIN = ["icon-192.png", "icon-512.png", "icon-maskable-512.png"];

function normalize(name, text) {
  if (name === "index.html") return text.replace(/app\.js\?v=pulse-[0-9a-fv]+/g, "app.js?v=");
  if (name === "app.js") return text.replace(/const SHELL_V = "pulse-[0-9a-fv]+"/, 'const SHELL_V = "pulse-"');
  return text;
}

export function shellFingerprint() {
  const hash = crypto.createHash("sha256");
  for (const name of [...TEXT, ...BIN]) {
    const buf = fs.readFileSync(path.join(root, name));
    hash.update(name);
    hash.update("\0");
    hash.update(TEXT.includes(name) ? normalize(name, buf.toString("utf8")) : buf);
    hash.update("\0");
  }
  return "pulse-" + hash.digest("hex").slice(0, 8);
}

function writeVersion(version) {
  const files = {
    "sw.js": [/const V = "pulse-[0-9a-fv]+"/, `const V = "${version}"`],
    "index.html": [/app\.js\?v=pulse-[0-9a-fv]+/, `app.js?v=${version}`],
    "app.js": [/const SHELL_V = "pulse-[0-9a-fv]+"/, `const SHELL_V = "${version}"`],
  };
  for (const [name, [pattern, replacement]] of Object.entries(files)) {
    const file = path.join(root, name);
    const next = fs.readFileSync(file, "utf8").replace(pattern, replacement);
    if (!next.includes(version)) throw new Error(name + " enthält die Shell-Version nicht");
    fs.writeFileSync(file, next);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const version = shellFingerprint();
  writeVersion(version);
  const again = shellFingerprint();
  if (again !== version) throw new Error("Shell-Hash ist nicht stabil: " + version + " → " + again);
  console.log(version);
}
