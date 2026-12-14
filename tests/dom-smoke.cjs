// DOM-Tests mit jsdom (npm i -D jsdom; npm run test:dom). Lädt index.html + app.js, simuliert fetch(data.json).
const { JSDOM } = require("jsdom"); const fs = require("fs"), assert = require("assert"), { execFileSync } = require("child_process"), os = require("os"), path = require("path");
const root = path.join(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8").replace('<script src="app.js"></script>', () => "<script>" + fs.readFileSync(path.join(root, "app.js"), "utf8") + "</script>");
const tmp = path.join(os.tmpdir(), "pulse-dom.json"); fs.rmSync(tmp, { force: true });
execFileSync("node", ["scripts/build-data.mjs"], { cwd: root, env: { ...process.env, MOCK: "1", OUT: tmp }, stdio: "ignore" });
const live = () => { const d = JSON.parse(fs.readFileSync(tmp, "utf8")); d.meta.demo = false; return d; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
async function boot(data) {
  const errs = []; const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/", beforeParse(w) {
    w.fetch = async (u) => { if (String(u).includes("data.json")) return data == null ? { ok: false } : { ok: true, json: async () => data }; throw new Error("net"); };
    try { w.sessionStorage.setItem("pulse_gate_ok", "1"); } catch (_) {}
    w.IntersectionObserver = class { observe() {} disconnect() {} }; w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
    w.Element.prototype.scrollIntoView = () => {}; w.URL.createObjectURL = () => "b"; w.AbortSignal.timeout = () => undefined; w.confirm = () => true;
    try { Object.defineProperty(w.Location.prototype, "reload", { configurable: true, value() {} }); } catch (_) {}
    w.addEventListener("error", (e) => errs.push(e.message)); } });
  await wait(600); const w = dom.window, d = w.document; return { w, d, errs, $: (s) => d.querySelector(s), t: (id) => d.getElementById(id).textContent,
    set: (id, v) => { const e = d.getElementById(id); e.value = v; e.dispatchEvent(new w.Event("input", { bubbles: true })); }, click: (s) => (typeof s === "string" ? d.querySelector(s) : s).dispatchEvent(new w.Event("click", { bubbles: true })) };
}
(async () => {
  // ---- Rechner
  let p = await boot(live()); p.set("calcAccount", 10000); p.set("calcRisk", 100); p.set("calcEntry", 100); p.set("calcStop", 95);
  ok(p.t("calcShares") === "20" && p.t("calcMaxLoss") === "$100", "Long single");
  p.set("calcStop", 105); ok(p.t("calcShares") === "—" && /falschen Seite/.test(p.t("calcWarn")), "Long: Stop falsche Seite");
  p.click("#dirShort"); p.set("calcStop", 105); ok(p.t("calcShares") === "20" && p.t("calcWarn") === "", "Short single");
  p.set("calcStop", 95); ok(p.t("calcShares") === "—" && /falschen Seite/.test(p.t("calcWarn")), "Short: Stop unter Entry abgelehnt");
  p.click("#stopTwo"); p.set("calcStop", 105); p.set("calcStop2", 110);
  ok(p.t("calcShares") === "13" && p.t("calcMaxLoss") === "$100", "Short 2-Stop: 13 Stück, 100 $ Verlust (" + p.t("calcShares") + "/" + p.t("calcMaxLoss") + ")");
  p.set("calcStop2", 102); ok(/weiter vom Entry/.test(p.t("calcWarn")), "Stop2 näher als Stop1");
  p.set("calcStop2", 95); ok(p.t("calcShares") === "—" && /Stop 2 liegt auf der falschen Seite/.test(p.t("calcWarn")), "Stop2 falsche Seite");
  p.set("calcStop2", ""); ok(/Stop 2 fehlt/.test(p.t("calcWarn")), "Stop2 fehlt");
  p.click("#dirLong"); p.set("calcStop", 95); p.set("calcStop2", 90); ok(p.t("calcShares") === "13" && p.t("calcMaxLoss") === "$100", "Long 2-Stop");
  p.set("calcAccount", 1000); ok(/Hebel/.test(p.t("calcWarn")), "Position > Konto");
  p.set("calcAccount", 4000); ok(/25 %/.test(p.t("calcWarn")), "Gewicht > 25 %");
  ok(p.errs.length === 0, "keine JS-Fehler Rechner: " + p.errs);
  p.set("momPerf", -100); p.set("momRs", 90); p.click("#momApplyBtn");
  const momTxt = [...p.d.querySelectorAll("#momTable tbody tr")].map((tr) => tr.textContent);
  ok(momTxt.every((t) => t.includes("Keine Treffer") || /RS (9\d|100)/.test(t)), "Momentum: RS-Grenze gilt auch mit 1M-Performance → " + momTxt.slice(0, 2).join(" | "));
  // ---- Journal: erfassen, bearbeiten, CSV-Import
  const add = (tk, e, s, x) => { p.set("jnTicker", tk); p.set("jnEntry", e); p.set("jnStop", s); p.set("jnExit", x); p.click("#jnSave"); };
  add("NVDA", 100, 95, ""); ok(p.d.querySelectorAll("#jnTable tbody tr").length === 1, "Trade angelegt");
  p.click('[data-act="edit"]'); ok(p.t("jnSave") === "Aktualisieren" && p.d.getElementById("jnTicker").value === "NVDA" && !p.d.getElementById("jnCancel").hidden, "Edit-Modus");
  p.set("jnExit", 110); p.click("#jnSave"); ok(p.d.querySelectorAll("#jnTable tbody tr").length === 1 && /\+2,00R/.test(p.t("jnTable")), "Edit gespeichert (R +2,00)");
  const csv = ['Datum,Ticker,Richtung,Setup,Entry,Stop,Exit,Stück,R,Notiz', '"2026-01-05","AAPL","Long","Breakout","100","95","110","10","2.00","gut"', '"2026-01-06","<b>X</b>","Long","Breakout","10","9","","","",""',
    '"2026-01-07","MSFT","Long","Breakout","10","12","","","",""', '"2026-01-08","TSLA","Short","Pullback","50","55","45","5","","\'=1+1"', '"2026-01-09","BAD","Long","Breakout","abc","9","","","",""', '"2026-01-05","AAPL","Long","Breakout","100","95","110","10","2.00","dup"'].join("\n");
  const inp = p.d.getElementById("jnCsvFile"); Object.defineProperty(inp, "files", { value: [{ text: async () => csv }], configurable: true }); inp.dispatchEvent(new p.w.Event("change")); await wait(200);
  ok(/2 Trades importiert, 4 abgelehnt/.test(p.d.querySelector(".toast").textContent), "CSV: 2 gültig, 4 abgelehnt/Duplikat → " + p.d.querySelector(".toast").textContent);
  const jr = JSON.parse(p.w.localStorage.getItem("pulse_journal")); ok(jr.length === 3 && !jr.some((t) => /[<>]/.test(t.ticker + t.note)) && jr.find((t) => t.ticker === "TSLA").note === "=1+1", "CSV: gespeicherte Daten sauber");
  // ---- Settings-Import-Whitelist
  const bad = { pulse: 1, data: { pulse_journal: '[1,"x"]', pulse_watch: '["<b>X</b>"]', pulse_finnhub: 'abc"><x>', pulse_calc: "{}", pulse_chk_ml: '{"0":true}', pulse_evil: "1" } };
  const si = p.d.getElementById("impFile"); Object.defineProperty(si, "files", { value: [{ text: async () => JSON.stringify(bad) }], configurable: true }); si.dispatchEvent(new p.w.Event("change")); await wait(200);
  ok(/2 Einträge importiert, 4 abgelehnt/.test([...p.d.querySelectorAll(".toast")].pop().textContent), "Settings-Import: Whitelist");
  // ---- XSS
  const x = live(), P = "<img src=x onerror=window.__pwn=1>"; x.narratives[0].name = P; x.quotes.us[0].name = P; x.opportunities[0].name = P; x.opportunities[0].quality = 'Leader"><img src=x onerror=window.__pwn=1>';
  x.screener[0].ticker = P; x.martin.leader[0].ticker = P; x.martin.leader[0].theme = P; x.changes[0].text = P; x.regime.components[0].name = P; x.regime.state = P;
  p = await boot(x); ok(p.d.querySelectorAll("img").length === 0 && !p.w.__pwn, "XSS: keine eingeschleusten Elemente");
  // ---- Banner & Leerzustände
  p = await boot(null); ok(/^DEMO – keine data\.json/.test(p.$("#statusBanner").textContent) && /Keine data\.json/.test(p.t("mlBoard")), "Banner/Board: data.json fehlt");
  { const demo = live(); demo.meta.demo = true; p = await boot(demo); ok(/Platzhalter/.test(p.$("#statusBanner").textContent) && /Platzhalter-data\.json/.test(p.t("mlBoard")), "Banner/Board: Platzhalter"); }
  p = await boot(live()); ok(p.$("#statusBanner").classList.contains("ok") && /^LIVE ·/.test(p.$("#statusBanner").textContent), "Banner: LIVE frisch");
  let o = live(); o.meta.generated = new Date(Date.now() - 30 * 36e5).toISOString(); p = await boot(o); ok(/veraltet/.test(p.$("#statusBanner").textContent) && p.$("#statusBanner").classList.contains("warn"), "Banner: > 26 h veraltet");
  o = live(); o.meta.partial = true; o.meta.failed = 3; p = await boot(o); ok(/Teilweise Daten \(3/.test(p.$("#statusBanner").textContent), "Banner: partial");
  o = live(); delete o.martin; p = await boot(o); ok(/keine Board-Daten/.test(p.t("mlBoard")), "Board: live ohne martin");
  o = live(); o.martin.premarket = []; p = await boot(o); p.click('[data-tab="premarket"]'); ok(/Daten geladen – aktuell keine Treffer/.test(p.t("mlBoard")), "Board: keine Treffer ≠ keine Daten");
  console.log(`DOM-SMOKE OK (${n} Prüfungen)`); process.exit(0);
})().catch((e) => { console.error("FAIL:", e.message); process.exit(1); });
