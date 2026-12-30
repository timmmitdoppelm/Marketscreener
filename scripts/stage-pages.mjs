import { copyFileSync, lstatSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validate } from "./schema.mjs";

const publicFiles = [
  "index.html", "app.js", "chat.js", "data.json", "manifest.webmanifest", "sw.js",
  "icon-192.png", "icon-512.png", "icon-maskable-512.png",
  "playbook-martin.html", "playbook-qulla.html", "playbook-gcr.html", "playbooks.css", "playbooks.js",
];

try {
  const destination = process.argv[2];
  if (!destination) throw new Error("Usage: node scripts/stage-pages.mjs <new-directory>");
  for (const file of publicFiles) {
    if (!lstatSync(file).isFile()) throw new Error(`${file} must be a regular file`);
  }
  const data = JSON.parse(readFileSync("data.json", "utf8"));
  const errors = validate(data);
  if (errors.length) throw new Error(`Invalid data.json: ${errors.join("; ")}`);
  if (data.meta.demo || !Number.isFinite(Date.parse(data.meta.generated))) {
    throw new Error("data.json must contain non-demo data with a valid generation timestamp");
  }

  // Refuse to reuse a directory that might contain unrelated files.
  mkdirSync(destination);
  for (const file of publicFiles) copyFileSync(file, join(destination, file));
  console.log(`Staged ${publicFiles.length} public files in ${destination}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
