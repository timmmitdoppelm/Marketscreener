// S&P 500, Nasdaq 100 und DAX. Ohne Netz gilt die mitgelieferte Liste.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const fallbackPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "constituents-fallback.json");

export function yahooTicker(symbol) {
  return String(symbol || "").trim().replace(/\./g, "-");
}

function decode(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function tableRows(html, tableId) {
  const start = html.indexOf(`id="${tableId}"`);
  if (start < 0) return [];
  const slice = html.slice(start, html.indexOf("</table>", start));
  return [...slice.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((match) =>
    [...match[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((cell) => decode(cell[1]))
  ).filter((row) => row.length);
}

function daxRows(html) {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((match) => match[0]);
  for (const table of tables) {
    const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((match) =>
      [...match[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((cell) => decode(cell[1]))
    );
    if (rows[0]?.[0] === "Ticker" && rows.some((row) => /\.(DE|PA)$/.test(String(row[0] || "")))) return rows;
  }
  return [];
}

function add(map, row) {
  if (!row.t) return;
  const prev = map.get(row.t);
  if (!prev) { map.set(row.t, row); return; }
  if (row.index && !prev.index.includes(row.index)) prev.index += " · " + row.index;
  if (!prev.sector && row.sector) prev.sector = row.sector;
  if (!prev.name && row.name) prev.name = row.name;
}

export function parseConstituents({ spxHtml = "", ndxHtml = "", daxHtml = "" } = {}) {
  const map = new Map();
  for (const row of tableRows(spxHtml, "constituents").slice(1)) {
    if (row.length < 3) continue;
    add(map, { t: yahooTicker(row[0]), name: row[1], sector: row[2], index: "S&P 500", market: "US" });
  }
  for (const row of tableRows(ndxHtml, "constituents").slice(1)) {
    if (row.length < 2) continue;
    add(map, { t: yahooTicker(row[0]), name: row[1], sector: row[3] || row[2] || "", index: "Nasdaq 100", market: "US" });
  }
  for (const row of daxRows(daxHtml).slice(1)) {
    if (!/\.(DE|PA)$/.test(String(row[0] || ""))) continue;
    add(map, { t: row[0], name: row[2] || row[0], sector: row[3] || "", index: "DAX", market: "EU" });
  }
  return [...map.values()];
}

export function readFallback() {
  const parsed = JSON.parse(fs.readFileSync(fallbackPath, "utf8"));
  return Array.isArray(parsed.rows) ? parsed.rows : [];
}

async function readPage(url, pull) {
  const response = await pull(url, { "User-Agent": "Mozilla/5.0" });
  if (!response || !response.ok) throw new Error("HTTP " + (response && response.status));
  return response.text();
}

export async function loadConstituents({ mock = false, pull } = {}) {
  const fallback = readFallback();
  if (mock || !pull) return { rows: fallback, source: "fallback" };
  try {
    const [spxHtml, ndxHtml, daxHtml] = await Promise.all([
      readPage("https://en.wikipedia.org/wiki/List_of_S%26P_500_companies", pull),
      readPage("https://en.wikipedia.org/wiki/List_of_NASDAQ-100_companies", pull),
      readPage("https://en.wikipedia.org/wiki/DAX", pull),
    ]);
    const rows = parseConstituents({ spxHtml, ndxHtml, daxHtml });
    const us = rows.filter((row) => row.market === "US").length;
    const eu = rows.filter((row) => row.market === "EU").length;
    if (us < 400 || eu < 30) throw new Error(`Liste zu kurz (${us} US, ${eu} EU)`);
    return { rows, source: "wikipedia" };
  } catch (error) {
    console.warn("Indexlisten nicht geladen, Fallback bleibt:", error && error.message ? error.message : error);
    return { rows: fallback, source: "fallback" };
  }
}
