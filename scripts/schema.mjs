// Schema-Prüfung für data.json (grobe Typen + Pflichtfelder). Gibt eine Liste von Fehlern zurück (leer = gültig).
export function validate(d) {
  const e = [], is = (v, t) => (t === "array" ? Array.isArray(v) : t === "object" ? !!v && typeof v === "object" && !Array.isArray(v) : typeof v === t);
  const need = (o, k, t, p = "") => { if (!o || !is(o[k], t)) e.push(`${p}${k}: erwartet ${t}`); return o ? o[k] : undefined; };
  if (!is(d, "object")) return ["data.json ist kein Objekt"];
  const m = need(d, "meta", "object"); need(m, "generated", "string", "meta."); need(m, "demo", "boolean", "meta.");
  const r = need(d, "regime", "object"); need(r, "score", "number", "regime."); need(r, "state", "string", "regime."); need(r, "components", "array", "regime.");
  const h = need(d, "health", "object"); need(h, "score", "number", "health."); need(h, "mas", "object", "health."); need(h, "breadth", "array", "health."); need(h, "series", "array", "health.");
  for (const k of ["narratives", "opportunities", "screener"]) need(d, k, "array");
  const q = need(d, "quotes", "object"); for (const g of ["us", "global", "cmdty"]) need(q, g, "array", "quotes.");
  if (is(r && r.score, "number") && (r.score < 0 || r.score > 100)) e.push("regime.score außerhalb 0–100");
  if (is(d.narratives, "array") && !d.narratives.length) e.push("narratives leer");
  if (is(d.opportunities, "array") && !d.opportunities.length) e.push("opportunities leer");
  // history optional, aber wenn vorhanden: Array
  if (d.history != null && !Array.isArray(d.history)) e.push("history: erwartet array");
  if (is(d.martin, "object")) for (const k of ["leader", "potent", "premarket", "mega", "etfs"]) if (!Array.isArray(d.martin[k])) e.push(`martin.${k}: erwartet array`);
  return e;
}
