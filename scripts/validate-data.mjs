// Nutzung: node scripts/validate-data.mjs data.json  → Exit-Code 1 bei Fehlern
import fs from "node:fs"; import { validate } from "./schema.mjs";
const f = process.argv[2] || "data.json"; let d;
try { d = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { console.error(`${f}: kein gültiges JSON (${e.message})`); process.exit(1); }
const errs = validate(d);
if (errs.length) { console.error(`${f}: ungültig\n- ` + errs.join("\n- ")); process.exit(1); }
console.log(`${f}: gültig (demo=${d.meta.demo}, partial=${!!d.meta.partial})`);
