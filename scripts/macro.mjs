// Marktlage aus Fed H.6, EZB, Weltbank und Yahoo. Fehlende Reihen bleiben leer.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchYahooChart } from "./yahoo-chart.mjs";

const r2 = (value, digits = 2) => value == null || !Number.isFinite(+value) ? null : +(+value).toFixed(digits);

function last(series) {
  return Array.isArray(series) && series.length ? series.at(-1) : null;
}

function change(series, back) {
  if (!Array.isArray(series) || series.length <= back) return null;
  const now = series.at(-1)?.v, prev = series.at(-1 - back)?.v;
  if (!Number.isFinite(now) || !Number.isFinite(prev) || prev === 0) return null;
  return (now / prev - 1) * 100;
}

function pointChange(series, back) {
  if (!Array.isArray(series) || series.length <= back) return null;
  const now = series.at(-1)?.v, prev = series.at(-1 - back)?.v;
  if (!Number.isFinite(now) || !Number.isFinite(prev)) return null;
  return now - prev;
}

function mockSeries(start, step, n = 24) {
  return Array.from({ length: n }, (_, i) => ({ d: `2026-${String(Math.floor(i / 2) + 1).padStart(2, "0")}-15`, v: r2(start + i * step, 2) }));
}

export function mockMacro() {
  const m2 = mockSeries(22000, 40, 18);
  const tnx = mockSeries(4.2, 0.02, 40);
  return {
    asOf: "mock",
    stance: "gemischt",
    summary: "MOCK-Marktlage: Geldmenge, Anleihen, Fed und EZB sind Platzhalter.",
    notes: ["MOCK"],
    missing: [],
    tiles: [
      { id: "m2", label: "USA M2", value: 23623.4, unit: "Mrd. $", change: 4.1, changeLabel: "ggü. Vorjahr", hint: "Fed H.6, saisonbereinigt" },
      { id: "m3", label: "Euroraum M3", value: 17764, unit: "Mrd. €", change: 3.2, changeLabel: "ggü. Vorjahr", hint: "EZB" },
      { id: "tnx", label: "USA 10 Jahre", value: 4.6, unit: "%", change: 0.12, changeLabel: "20 Sitzungen, Prozentpunkte", hint: "Yahoo ^TNX" },
      { id: "fed", label: "Fed-Funds-Future", value: 4.35, unit: "%", change: -0.05, changeLabel: "20 Sitzungen, Prozentpunkte", hint: "100 minus ZQ=F" },
      { id: "ecb", label: "EZB-Einlagensatz", value: 2.75, unit: "%", change: 0.25, changeLabel: "letzte Änderung", hint: "EZB" },
    ],
    series: { m2, tnx, dxy: mockSeries(104, 0.05, 40), curve: mockSeries(0.4, 0.01, 40) },
  };
}

async function readText(pull, url, ms = 20000) {
  const response = await pull(url, { "User-Agent": "Mozilla/5.0", Accept: "*/*" });
  if (!response || !response.ok) throw new Error("HTTP " + (response && response.status));
  return response;
}

function parseCsvObs(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  const time = header.indexOf("TIME_PERIOD"), value = header.indexOf("OBS_VALUE");
  if (time < 0 || value < 0) return [];
  return lines.slice(1).map((line) => {
    const cols = line.split(",");
    const v = Number(cols[value]);
    return cols[time] && Number.isFinite(v) ? { d: cols[time], v } : null;
  }).filter(Boolean);
}

function parseEcbJson(payload) {
  const values = payload?.structure?.dimensions?.observation?.[0]?.values || [];
  const observations = payload?.dataSets?.[0]?.series?.["0:0:0:0:0:0:0"]?.observations || {};
  return values.map((item, i) => {
    const v = observations[String(i)]?.[0];
    return item?.id && Number.isFinite(v) ? { d: item.id, v } : null;
  }).filter(Boolean);
}

async function yahooSeries(pull, symbol, range = "1y") {
  const parsed = await fetchYahooChart(symbol, range, "1d", pull);
  if (!parsed || !parsed.rows.length) return [];
  return parsed.rows.map((row) => ({ d: row.d, v: row.c })).filter((row) => Number.isFinite(row.v));
}

async function loadUsM2() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-h6-"));
  const zip = path.join(dir, "h6.zip");
  try {
    const response = await fetch("https://www.federalreserve.gov/releases/h6/data/FRB_h6_xml.zip", {
      signal: AbortSignal.timeout(30000),
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) throw new Error("H6 " + response.status);
    fs.writeFileSync(zip, Buffer.from(await response.arrayBuffer()));
    const xml = execFileSync("unzip", ["-p", zip, "H6_data.xml"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    const block = xml.match(/<kf:Series[^>]*SERIES_NAME="M2\.M"[\s\S]*?<\/kf:Series>/);
    if (!block) throw new Error("M2.M fehlt");
    return [...block[0].matchAll(/OBS_VALUE="([^"]+)"\s+TIME_PERIOD="([^"]+)"/g)].map((match) => ({ d: match[2], v: Number(match[1]) })).filter((row) => Number.isFinite(row.v));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function worldBank(country) {
  const url = `https://api.worldbank.org/v2/country/${country}/indicator/FM.LBL.BMNY.CN?format=json&per_page=8&date=2018:2026`;
  const response = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { "User-Agent": "Mozilla/5.0" } });
  if (!response.ok) throw new Error("Weltbank " + response.status);
  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload[1] || [] : [];
  return rows.filter((row) => row && row.value != null).map((row) => ({ d: String(row.date), v: Number(row.value) })).filter((row) => Number.isFinite(row.v)).sort((a, b) => a.d.localeCompare(b.d));
}

function yoy(series, months) {
  if (!series || series.length <= months) return null;
  const now = series.at(-1).v, prev = series.at(-1 - months).v;
  if (!Number.isFinite(now) || !Number.isFinite(prev) || prev === 0) return null;
  return (now / prev - 1) * 100;
}

function stanceOf(bits) {
  const score = bits.reduce((sum, bit) => sum + bit, 0);
  if (score >= 2) return "eher riskant";
  if (score <= -2) return "eher vorsichtig";
  return "gemischt";
}

export async function loadMacro({ mock = false, pull } = {}) {
  if (mock) return mockMacro();
  if (!pull) return null;
  const missing = [];
  const notes = [];
  const tiles = [];
  const series = {};
  const bits = [];

  let m2 = [];
  try { m2 = await loadUsM2(); } catch (error) { missing.push("USA M2"); console.warn("USA M2:", error.message || error); }
  if (m2.length) {
    series.m2 = m2.slice(-24);
    const growth = yoy(m2, 12);
    tiles.push({ id: "m2", label: "USA M2", value: r2(last(m2).v, 1), unit: "Mrd. $", change: r2(growth, 1), changeLabel: "ggü. Vorjahr", hint: "Fed H.6, saisonbereinigt, Stand " + last(m2).d });
    if (growth != null) notes.push(`Die US-Geldmenge M2 liegt ${r2(growth, 1)} % über dem Vorjahr.`);
    if (growth != null) bits.push(growth > 6 ? 1 : growth < 1 ? -1 : 0);
  }

  let m3 = [];
  try {
    const response = await readText(pull, "https://data-api.ecb.europa.eu/service/data/BSI/M.U2.Y.V.M30.X.1.U2.2300.Z01.E?lastNObservations=18&format=csvdata");
    m3 = parseCsvObs(await response.text());
  } catch (error) { missing.push("Euroraum M3"); console.warn("M3:", error.message || error); }
  if (m3.length) {
    series.m3 = m3.map((row) => ({ d: row.d, v: r2(row.v / 1000, 1) }));
    const growth = yoy(m3, 12);
    tiles.push({ id: "m3", label: "Euroraum M3", value: r2(last(m3).v / 1000, 0), unit: "Mrd. €", change: r2(growth, 1), changeLabel: "ggü. Vorjahr", hint: "EZB, Stand " + last(m3).d });
    if (growth != null) notes.push(`Die Geldmenge M3 im Euroraum liegt ${r2(growth, 1)} % über dem Vorjahr.`);
  }

  for (const [country, label, id] of [["CHN", "China Breitgeld", "cn"], ["JPN", "Japan Breitgeld", "jp"]]) {
    try {
      const rows = await worldBank(country);
      if (!rows.length) throw new Error("leer");
      const growth = rows.length > 1 ? (rows.at(-1).v / rows.at(-2).v - 1) * 100 : null;
      tiles.push({ id, label, value: rows.at(-1).v, unit: "Landeswährung", change: r2(growth, 1), changeLabel: "ggü. Vorjahr", hint: "Weltbank, Jahreswert " + rows.at(-1).d + ", nicht mit M2 addierbar" });
      series[id] = rows.map((row) => ({ d: row.d, v: row.v }));
    } catch (error) { missing.push(label); console.warn(label, error.message || error); }
  }
  notes.push("Eine einheitliche Weltgeldmenge liefern diese freien Quellen nicht. USA, Euroraum, China und Japan stehen deshalb getrennt.");

  const yahoo = {};
  for (const symbol of ["^IRX", "^FVX", "^TNX", "^TYX", "DX-Y.NYB", "TLT", "IEF", "HYG", "LQD", "^VIX", "^GSPC", "^GDAXI", "GC=F", "CL=F", "ZQ=F", "EURUSD=X"]) {
    try { yahoo[symbol] = await yahooSeries(pull, symbol); }
    catch { yahoo[symbol] = []; }
    if (!yahoo[symbol].length) missing.push(symbol);
  }

  const addYield = (id, label, symbol) => {
    const rows = yahoo[symbol] || [];
    if (!rows.length) return;
    series[id] = rows.slice(-80);
    tiles.push({ id, label, value: r2(last(rows).v, 2), unit: "%", change: r2(pointChange(rows, 20), 2), changeLabel: "20 Sitzungen, Prozentpunkte", hint: "Yahoo " + symbol + ", Stand " + last(rows).d });
  };
  addYield("irx", "USA 13 Wochen", "^IRX");
  addYield("fvx", "USA 5 Jahre", "^FVX");
  addYield("tnx", "USA 10 Jahre", "^TNX");
  addYield("tyx", "USA 30 Jahre", "^TYX");

  if ((yahoo["^TNX"] || []).length && (yahoo["^IRX"] || []).length) {
    const short = new Map(yahoo["^IRX"].map((row) => [row.d, row.v]));
    const curve = yahoo["^TNX"].filter((row) => short.has(row.d)).map((row) => ({ d: row.d, v: r2(row.v - short.get(row.d), 2) }));
    if (curve.length) {
      series.curve = curve.slice(-80);
      const spread = last(curve).v;
      tiles.push({ id: "curve", label: "Kurve 10J minus 13W", value: spread, unit: "Pp.", change: r2(pointChange(curve, 20), 2), changeLabel: "20 Sitzungen", hint: "Yahoo ^TNX minus ^IRX" });
      notes.push(spread < 0 ? "Die US-Kurve 10 Jahre gegen 13 Wochen ist invers." : "Die US-Kurve 10 Jahre gegen 13 Wochen ist positiv.");
      bits.push(spread < 0 ? -1 : 0);
    }
  }

  const zq = yahoo["ZQ=F"] || [];
  if (zq.length) {
    const implied = zq.map((row) => ({ d: row.d, v: r2(100 - row.v, 3) }));
    series.fed = implied.slice(-80);
    tiles.push({ id: "fed", label: "Fed-Funds-Future", value: last(implied).v, unit: "%", change: r2(pointChange(implied, 20), 2), changeLabel: "20 Sitzungen, Prozentpunkte", hint: "100 minus ZQ=F, Stand " + last(implied).d });
    notes.push(`Der nächste Fed-Funds-Future impliziert etwa ${last(implied).v} %.`);
  }

  try {
    const response = await readText(pull, "https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV?lastNObservations=6&format=csvdata");
    const rows = parseCsvObs(await response.text());
    if (rows.length) {
      const prev = rows.length > 1 ? rows.at(-2).v : null;
      tiles.push({ id: "ecb", label: "EZB-Einlagensatz", value: last(rows).v, unit: "%", change: prev == null ? null : r2(last(rows).v - prev, 2), changeLabel: "letzte Änderung", hint: "EZB, gültig ab " + last(rows).d });
      notes.push(`Der EZB-Einlagensatz steht bei ${last(rows).v} %.`);
      series.ecb = rows;
    } else missing.push("EZB-Einlagensatz");
  } catch (error) { missing.push("EZB-Einlagensatz"); console.warn("EZB:", error.message || error); }

  try {
    const response = await fetch("https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y?lastNObservations=80&format=jsondata", { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const rows = parseEcbJson(await response.json());
    if (rows.length) {
      series.bund = rows;
      tiles.push({ id: "bund", label: "Euroraum 10 Jahre", value: r2(last(rows).v, 2), unit: "%", change: r2(pointChange(rows, 20), 2), changeLabel: "20 Sitzungen, Prozentpunkte", hint: "EZB-Zinskurve, Stand " + last(rows).d });
    } else missing.push("Euroraum 10 Jahre");
  } catch (error) { missing.push("Euroraum 10 Jahre"); console.warn("Bund:", error.message || error); }

  const addLevel = (id, label, symbol, unit, hint) => {
    const rows = yahoo[symbol] || [];
    if (!rows.length) return;
    series[id] = rows.slice(-80);
    tiles.push({ id, label, value: r2(last(rows).v, symbol === "EURUSD=X" ? 4 : 2), unit, change: r2(change(rows, 20), 1), changeLabel: "20 Sitzungen", hint });
  };
  addLevel("dxy", "Dollar-Index", "DX-Y.NYB", "", "Yahoo DX-Y.NYB");
  addLevel("eur", "EUR/USD", "EURUSD=X", "", "Yahoo");
  addLevel("tlt", "TLT lange US-Anleihen", "TLT", "", "Kurs, nicht die Rendite");
  addLevel("vix", "VIX", "^VIX", "", "Yahoo");
  addLevel("spx", "S&P 500", "^GSPC", "", "Yahoo");
  addLevel("dax", "DAX", "^GDAXI", "", "Yahoo");
  addLevel("gold", "Gold", "GC=F", "", "fortlaufend");
  addLevel("oil", "WTI", "CL=F", "", "fortlaufend");

  if ((yahoo.HYG || []).length && (yahoo.LQD || []).length) {
    const lqd = new Map(yahoo.LQD.map((row) => [row.d, row.v]));
    const ratio = yahoo.HYG.filter((row) => lqd.get(row.d)).map((row) => ({ d: row.d, v: row.v / lqd.get(row.d) }));
    if (ratio.length) {
      series.credit = ratio.slice(-80).map((row) => ({ d: row.d, v: r2(row.v, 4) }));
      const move = change(ratio, 20);
      tiles.push({ id: "credit", label: "HYG gegen LQD", value: r2(last(ratio).v, 3), unit: "", change: r2(move, 1), changeLabel: "20 Sitzungen", hint: "steigt, wenn Hochzinsanleihen relativ fester sind" });
      if (move != null) {
        notes.push(move < -1.5 ? "Hochzinsanleihen haben gegen LQD nachgegeben." : "HYG gegen LQD ist über 20 Sitzungen ohne starken Bruch.");
        bits.push(move < -1.5 ? -1 : move > 1 ? 1 : 0);
      }
    }
  }

  const dxyMove = change(yahoo["DX-Y.NYB"] || [], 20);
  if (dxyMove != null) {
    notes.push(`Der Dollar-Index hat sich in 20 Sitzungen um ${r2(dxyMove, 1)} % bewegt.`);
    bits.push(dxyMove > 2 ? -1 : dxyMove < -2 ? 1 : 0);
  }
  const yieldMove = pointChange(yahoo["^TNX"] || [], 20);
  if (yieldMove != null) {
    notes.push(`Die 10-jährige US-Rendite hat sich in 20 Sitzungen um ${r2(yieldMove, 2)} Prozentpunkte bewegt.`);
    bits.push(yieldMove > 0.25 ? -1 : yieldMove < -0.25 ? 1 : 0);
  }

  if (!tiles.length) return null;
  const stance = stanceOf(bits);
  const summary = `Einordnung ${stance}. ` + notes.slice(0, 4).join(" ") + " Keine Anlageberatung.";
  return { asOf: new Date().toISOString(), stance, summary, notes, missing, tiles, series };
}
