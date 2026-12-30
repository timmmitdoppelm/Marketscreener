// DOM-Tests mit jsdom (npm i -D jsdom; npm run test:dom). Lädt index.html + app.js, simuliert fetch(data.json).
const { JSDOM } = require("jsdom"); const fs = require("fs"), assert = require("assert"), { execFileSync } = require("child_process"), os = require("os"), path = require("path");
const root = path.join(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/<script src="app\.js(?:\?[^"]*)?"><\/script>/, () => "<script>" + fs.readFileSync(path.join(root, "app.js"), "utf8") + "</script>");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-dom-")), tmp = path.join(tempDir, "data.json");
let fixture;
try {
  execFileSync("node", ["scripts/build-data.mjs"], { cwd: root, env: { ...process.env, MOCK: "1", OUT: tmp }, stdio: "ignore" });
  fixture = fs.readFileSync(tmp, "utf8");
} finally { fs.rmSync(tempDir, { recursive: true, force: true }); }
const live = () => { const d = JSON.parse(fixture); d.meta.demo = false; return d; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
async function boot(data, savedCalculator, nowIso, url = "http://localhost/") {
  const errs = [], chart = []; const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url, beforeParse(w) {
    if (nowIso) {
      const fixed = new w.Date(nowIso).getTime();
      const Orig = w.Date;
      function Clock(...args) {
        if (!new.target) return new Orig(fixed).toString();
        return args.length ? new Orig(...args) : new Orig(fixed);
      }
      Clock.now = () => fixed;
      Clock.parse = Orig.parse;
      Clock.UTC = Orig.UTC;
      Clock.prototype = Orig.prototype;
      w.Date = Clock;
    }
    w.fetch = async (u) => { if (String(u).includes("data.json")) return data == null ? { ok: false } : { ok: true, json: async () => data }; throw new Error("net"); };
    try { w.sessionStorage.setItem("pulse_gate_ok", "1"); } catch (_) {}
    if (savedCalculator) w.localStorage.setItem("pulse_calc", savedCalculator);
    w.IntersectionObserver = class { observe() {} disconnect() {} };
    w.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 400 });
    w.HTMLCanvasElement.prototype.getContext = function () {
      return new Proxy({}, { get: (ctx, key) => (...args) => {
        if (this.id === "regimeHist") chart.push([ctx.strokeStyle, key, ...args]);
      } });
    };
    w.Element.prototype.scrollIntoView = () => {}; w.URL.createObjectURL = () => "b"; w.AbortSignal.timeout = () => undefined; w.confirm = () => true;
    try { Object.defineProperty(w.Location.prototype, "reload", { configurable: true, value() {} }); } catch (_) {}
    w.addEventListener("error", (e) => errs.push(e.message)); } });
  await wait(600); const w = dom.window, d = w.document; return { w, d, errs, chart, $: (s) => d.querySelector(s), t: (id) => d.getElementById(id).textContent,
    set: (id, v) => { const e = d.getElementById(id); e.value = v; e.dispatchEvent(new w.Event("input", { bubbles: true })); }, click: (s) => (typeof s === "string" ? d.querySelector(s) : s).dispatchEvent(new w.Event("click", { bubbles: true })) };
}
(async () => {
  // ---- Rechner
  let p = await boot(live());
  p.set("calcAccount", 10000);
  const field = (id) => p.$(`#${id}`);
  const plan = () => [...p.d.querySelectorAll("#stopPlanTable tbody tr")].map((tr) =>
    [...tr.cells].slice(2).map((cell) => cell.textContent));
  const expectPlan = (rows, message) => { assert.deepStrictEqual(plan(), rows, message); n++; };
  const expectSize = (shares, loss, message) => {
    ok(p.t("calcShares") === shares && p.t("calcMaxLoss") === loss,
      `${message}: ${p.t("calcShares")} Stück, ${p.t("calcMaxLoss")}`);
  };
  const expectInvalid = (warning, message) => {
    const outputs = ["calcShares", "calcPositionValue", "calcRiskPerShare", "calcAccountPct", "calcMaxLoss"];
    ok(outputs.every((id) => p.t(id) === "—") && !p.$("#rrGrid").children.length &&
      p.$("#stopPlanWrap").style.display === "none" && !plan().length && warning.test(p.t("calcWarn")), message);
  };
  ok(["calcEntry", "calcStop", "calcStop2", "calcStop1Pct", "calcRisk", "calcAccount", "calcTicker", "calcRiskPct"]
    .every((id) => html.includes(`<label for="${id}">`)), "Rechner: Eingaben haben statische Labels");
  ok(field("calcStop1Pct").min === "0" && field("calcStop1Pct").max === "100" && field("calcStop1Pct").step === "1",
    "Rechner: ganzzahliger Stop-1-Zielanteil von 0 bis 100 %");
  for (const [direction, sign] of [["Long", 1], ["Short", -1]]) {
    p.click(`#dir${direction}`); p.click("#stopSingle");
    p.set("calcRisk", 100); p.set("calcEntry", 100); p.set("calcStop", 100 - sign * 5);
    expectSize("20", "$100", `${direction}: Single Stop`);
    ok(p.t("calcWarn") === "", `${direction}: gültiger Single Stop`);
    for (const value of ["", 0, -1]) {
      p.set("calcEntry", value); expectInvalid(/Entry muss größer/, `${direction}: ungültiger Entry (${value})`);
      p.set("calcEntry", 100);
      p.set("calcStop", value); expectInvalid(/Stop 1 (fehlt|muss größer)/, `${direction}: ungültiger Stop 1 (${value})`);
      p.set("calcStop", 100 - sign * 5);
    }
    for (const bad of [100, 100 + sign * 5]) {
      p.set("calcStop", bad); expectInvalid(/falschen Seite/, `${direction}: Stop 1 am/auf der falschen Seite des Entry`);
    }
    p.set("calcStop", 100 - sign * 5);
    p.click("#stopTwo"); p.set("calcStop2", 100 - sign * 10); p.set("calcStop1Pct", 50);
    expectSize("13", "$100", `${direction}: 2-Stop genau am Budget`);
    expectPlan([["6", "46,2%", "-$30"], ["7", "53,8%", "-$70"], ["13", "100%", "-$100"]],
      `${direction}: tatsächlicher Anteil und Verlust je Stop`);
    ok(p.t("calcRiskPerShare") === "$7,6923" &&
      p.$("#rrGrid .rr-price").textContent === (sign === 1 ? "107,6923" : "92,3077") &&
      p.$("#rrGrid .rr-pnl").textContent === "+$100", `${direction}: 1R entspricht dem tatsächlichen Verlust`);
    p.set("calcRisk", 99); expectSize("12", "$90", `${direction}: 13 Stück überschreiten nach der Aufteilung das Budget`);
    for (const bad of [100 - sign * 2, 100 - sign * 5]) {
      p.set("calcStop2", bad); expectInvalid(/weiter vom Entry/, `${direction}: Stop 2 ist näher oder gleich nah`);
    }
    p.set("calcStop2", 100 + sign * 5); expectInvalid(/Stop 2 liegt auf der falschen Seite/, `${direction}: Stop 2 falsche Seite`);
    for (const bad of ["", 0, -1]) {
      p.set("calcStop2", bad); expectInvalid(/Stop 2 (fehlt|muss größer)/, `${direction}: ungültiger Stop 2 (${bad})`);
    }
    p.set("calcStop2", 100 - sign * 10);
    p.set("calcStop1Pct", 0); expectSize("9", "$90", `${direction}: 0 % an Stop 1`);
    expectPlan([["0", "0%", "$0"], ["9", "100%", "-$90"], ["9", "100%", "-$90"]], `${direction}: nur Stop 2`);
    p.set("calcStop1Pct", 100); expectSize("19", "$95", `${direction}: 100 % an Stop 1`);
    expectPlan([["19", "100%", "-$95"], ["0", "0%", "$0"], ["19", "100%", "-$95"]], `${direction}: nur Stop 1`);
    p.set("calcStop2", ""); expectInvalid(/Stop 2 fehlt/, `${direction}: Stop 2 bleibt auch bei 100 % an Stop 1 Pflicht`);
    p.set("calcStop2", 100 - sign * 2); p.set("calcStop", 100 - sign); p.set("calcStop1Pct", 58); p.set("calcRisk", 71);
    expectSize("50", "$71", `${direction}: 58 % von 50 sind genau 29, nicht 28`);
    ok(plan()[0][0] === "29", `${direction}: ganzzahliger Zielanteil ohne Gleitkommafehler`);
    p.set("calcStop1Pct", 58.5); expectInvalid(/ganze Zahl/, `${direction}: Nachkommastelle im Zielanteil wird abgelehnt`);

    p.set("calcEntry", 2000); p.set("calcStop", 2000 - sign); p.set("calcStop2", 2000 - sign * 1000);
    p.set("calcStop1Pct", 99); p.set("calcRisk", 1000);
    expectSize("1", "$1.000", `${direction}: der Rundungseffekt kann viel mehr als ein Stück kosten`);
    p.set("calcRisk", 999);
    expectSize("0", "$0", `${direction}: die erste Aktie fällt vollständig an den weiteren Stop`);

    p.click("#stopSingle"); p.set("calcEntry", 10); p.set("calcStop", sign === 1 ? "9.9" : "10.1"); p.set("calcRisk", "3e-1");
    expectSize("3", "$0,3", `${direction}: Dezimalgrenze mit Exponent`);
    p.set("calcRisk", "0.29999999999999999");
    expectSize("2", "$0,2", `${direction}: Budget knapp unter Dezimalgrenze`);
    p.set("calcRisk", "0.09"); expectSize("0", "$0", `${direction}: Budget reicht für kein Stück`);
    ok(!p.$("#rrGrid").children.length && /nicht für ein Stück/.test(p.t("calcWarn")), `${direction}: keine Gewinnziele für null Stück`);
  }
  p.click("#dirLong"); p.click("#stopTwo"); p.set("calcEntry", 100); p.set("calcStop", 95);
  p.set("calcStop2", 90); p.set("calcRisk", 100); p.set("calcStop1Pct", 0);
  const restored = await boot(live(), p.w.localStorage.getItem("pulse_calc"));
  ok(restored.$("#calcStop1Pct").value === "0" && restored.t("calcShares") === "10" && restored.errs.length === 0,
    "Rechner: 0 % Stop-1-Zielanteil bleibt nach Neuladen erhalten");
  restored.w.close();
  p.set("calcStop1Pct", 50);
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
  const mixed = { pulse: 1, data: { pulse_journal: JSON.stringify([{ id: 5, date: "2026-01-05", ticker: "AAPL", dir: 1, setup: "Breakout", entry: 100, stop: 95, exit: 110, qty: 12.5, note: "teil" }, { id: "x", date: "nope" }]) } };
  Object.defineProperty(si, "files", { value: [{ text: async () => JSON.stringify(mixed) }], configurable: true }); si.dispatchEvent(new p.w.Event("change")); await wait(200);
  const kept = JSON.parse(p.w.localStorage.getItem("pulse_journal"));
  ok(Array.isArray(kept) && kept.length === 1 && kept[0].qty === 12.5, "Journal-Import behält Bruchstück und verwirft nur den kaputten Eintrag");
  // ---- XSS
  const x = live(), P = "<img src=x onerror=window.__pwn=1>"; x.narratives[0].name = P; x.quotes.us[0].name = P; x.opportunities[0].name = P; x.opportunities[0].quality = 'Leader"><img src=x onerror=window.__pwn=1>';
  x.screener[0].ticker = P; x.martin.leader[0].ticker = P; x.martin.leader[0].theme = P; x.changes[0].text = P; x.regime.components[0].name = P; x.regime.state = P;
  p = await boot(x); ok(p.d.querySelectorAll("img").length === 0 && !p.w.__pwn, "XSS: keine eingeschleusten Elemente");
  // ---- Banner & Leerzustände
  p = await boot(null); ok(/Daten nicht erreichbar/.test(p.t("statusBanner")) && p.t("regimeScore") === "—" && !/DEMO/.test(p.t("statusBanner")) && p.t("dataBadge") === "KEINE DATEN", "Fehler zeigt keine Demo-Zahlen"); p.w.close();
  p = await boot(null, null, null, "http://localhost/?demo=1"); ok(/demo=1/.test(p.t("statusBanner")) && p.t("regimeScore") === "49", "Demo nur mit ?demo=1"); p.w.close();
  { const demo = live(); demo.meta.demo = true; p = await boot(demo); ok(/Platzhalter/.test(p.$("#statusBanner").textContent) && /Platzhalter-data\.json/.test(p.t("mlBoard")), "Banner/Board: Platzhalter"); }
  p = await boot(live()); ok(p.$("#statusBanner").classList.contains("ok") && /^Datenstand ·/.test(p.$("#statusBanner").textContent), "Banner: Datenstand frisch");
  {
    const closed = live();
    const open = live();
    open.meta.holidays = open.meta.holidays.filter((day) => day !== "2026-12-25");
    const onHoliday = await boot(closed, null, "2026-12-25T15:00:00Z");
    const without = await boot(open, null, "2026-12-25T15:00:00Z");
    ok(onHoliday.t("sessionState") === "Closed" && onHoliday.t("sessionDetail") === "US-Feiertag", "meta.holidays schließt den 25.12.");
    ok(without.t("sessionState") === "OPEN" && without.t("sessionDetail") !== "US-Feiertag", "Fehlt der Tag in meta.holidays, gilt nicht die harte Liste");
    onHoliday.w.close();
    without.w.close();
  }
  let o = live(); o.meta.generated = new Date(Date.now() - 90 * 36e5).toISOString(); p = await boot(o); ok(/veraltet/.test(p.$("#statusBanner").textContent) && p.$("#statusBanner").classList.contains("warn"), "Banner: älter als die Wochenend-Toleranz");
  o = live(); o.meta.partial = true; o.meta.failed = 3; p = await boot(o); ok(/Teilweise Daten \(3/.test(p.$("#statusBanner").textContent), "Banner: partial");
  o = live(); o.meta.quoteFallback = 2; o.meta.quoteMiss = 1; o.meta.quoteSymbols = { fallback: ["ES=F", "NQ=F"] }; o.health.mas.atrExtension = "1.8"; p = await boot(o); ok(/Futures-Fallback 2× \(ES=F, NQ=F\), 1 ohne Kerze/.test(p.$("#statusBanner").textContent) && p.$("#statusBanner").classList.contains("warn") && p.$("#bannerExtra").hidden && /1\.8/.test(p.t("maGrid")) && p.t("regimeScore") !== "—", "Banner: Futures-Fallback einklappbar, Textzahl bleibt stehen");
  o = live(); o.meta.quoteFallback = 0; o.meta.quoteMiss = 0; o.meta.quoteRoll = 2; p = await boot(o); ok(/Roll\/offen 2×/.test(p.$("#statusBanner").textContent) && p.$("#statusBanner").classList.contains("ok") && !/Futures-Fallback/.test(p.$("#statusBanner").textContent), "Banner: Roll bleibt Info");
  o = live(); delete o.martin; p = await boot(o); ok(/keine Board-Daten/.test(p.t("mlBoard")), "Board: live ohne martin");
  o = live(); o.martin.premarket = []; p = await boot(o); p.click('[data-tab="premarket"]'); ok(/Daten geladen – aktuell keine Treffer/.test(p.t("mlBoard")), "Board: keine Treffer ≠ keine Daten");
  {
    const board = live();
    const sample = board.martin.leader[0];
    board.martin.leader = [
      { ...sample, ticker: "PULL", distEma21: 0.4, distEma50: 1.5, distHigh: -9, vol1w: 1.2, atrExt: 1 },
      { ...sample, ticker: "AWAY", distEma21: 6.2, distEma50: 8, distHigh: -9, vol1w: 1.2, atrExt: 1 },
    ];
    p = await boot(board);
    const tickers = () => [...p.d.querySelectorAll("#mlBoard tbody tr td:first-child strong")].map((el) => el.textContent);
    ok(tickers().includes("PULL") && tickers().includes("AWAY"), "Board: beide künstlichen Zeilen sichtbar");
    p.click('[data-mf="pull"]');
    ok(tickers().includes("PULL") && !tickers().includes("AWAY") && p.$('[data-mf="pull"]').classList.contains("active"), "nur EMA21-Pullback behält die passende Zeile");
    p.w.close();
  }
  {
    const marked = live();
    const gspc = marked.quotes.us.find((row) => row.symbol === "^GSPC");
    gspc.closeSrc = "proxy";
    gspc.proxy = "SPY";
    p = await boot(marked);
    ok(/Proxy SPY/.test(p.t("tableUS")), "Indexschluss aus dem Proxy ist gekennzeichnet");
    p.w.close();
  }
  // ---- History: chart gaps, real zeros and different chart/table windows
  o = live();
  o.history = o.history.slice(-34).map((h, i) => ({ ...h, health: { 30: 81, 32: 0, 33: 60 }[i] ?? null }));
  p = await boot(o);
  const rows = [...p.d.querySelectorAll("#scoreHistoryTable tbody tr")];
  ok(rows.length === 30 && /30 von 34/.test(p.t("scoreHistoryHint")), "Historie: Tabelle zeigt 30 neueste von 34 Punkten");
  ok(rows[0].cells[0].textContent === o.history.at(-1).date && rows[0].cells[7].textContent === "Live", "Historie: neuester Live-Punkt zuerst");
  ok(rows[1].cells[3].textContent === "0" && rows[2].cells[3].textContent === "—", "Historie: 0 ist nicht fehlend");
  ok(/34 Datumspunkte.*Index Health 3\/34/.test(p.t("regimeHistHint")), "Historie: Diagramm zählt auch Lücken transparent");
  const healthPath = p.chart.filter(([color, op]) => color === "#e5c07b" && /^(moveTo|lineTo|arc)$/.test(op));
  ok(healthPath.map(([, op]) => op).join() === "moveTo,moveTo,lineTo,arc" && healthPath[1][3] === 98, "Historie: Health-Linie bricht bei Lücken und zeichnet tatsächliches 0");
  ok(p.d.querySelectorAll(".chart-source").length >= 16 && /Quelle: Coin Metrics/.test(p.d.body.textContent), "Graphen nennen ihre Quelle");
  const martinDom = new JSDOM(fs.readFileSync(path.join(root, "playbook-martin.html"), "utf8").replace('<script src="playbooks.js"></script>', () => "<script>" + fs.readFileSync(path.join(root, "playbooks.js"), "utf8") + "</script>"), { runScripts: "dangerously", url: "http://localhost/playbook-martin.html", beforeParse(w) { w.sessionStorage.setItem("pulse_gate_ok", "1"); } });
  const setMartin = (id, v) => { const e = martinDom.window.document.getElementById(id); e.value = v; e.dispatchEvent(new martinDom.window.Event("input", { bubbles: true })); };
  setMartin("rkStop", "1.5");
  ok(/33,3 %/.test(martinDom.window.document.getElementById("rkImplied").textContent), "Luk-Rechner: 0,5 % ÷ 1,5 % = 33,3 %");
  setMartin("rkStop", "6");
  ok(/8,3 %/.test(martinDom.window.document.getElementById("rkImplied").textContent), "Luk-Rechner: 0,5 % ÷ 6 % = 8,3 %");
  martinDom.window.close();
  const martinBook = fs.readFileSync(path.join(root, "playbook-martin.html"), "utf8");
  const qullaBook = fs.readFileSync(path.join(root, "playbook-qulla.html"), "utf8");
  for (const id of ["mlStats", "mlMath", "mlPullback", "mlHistory", "mlMistakes", "mlRegister"]) ok(martinBook.includes(`id="${id}"`), "Martin-Playbook: " + id);
  for (const id of ["qqPrimary", "qqMarket", "qqExit", "qqExpectancy", "qqLessons", "exOut"]) ok(qullaBook.includes(`id="${id}"`), "Qulla-Playbook: " + id);
  ok(!!p.$("#momLukPullbackBtn"), "vorhanden: momLukPullbackBtn");
  const book = new JSDOM(qullaBook.replace('<script src="playbooks.js"></script>', () => "<script>" + fs.readFileSync(path.join(root, "playbooks.js"), "utf8") + "</script>"), { runScripts: "dangerously", url: "http://localhost/playbook-qulla.html", beforeParse(w) { w.sessionStorage.setItem("pulse_gate_ok", "1"); } });
  const setBook = (id, v) => { const e = book.window.document.getElementById(id); e.value = v; e.dispatchEvent(new book.window.Event("input", { bubbles: true })); };
  setBook("exWin", "27"); setBook("exAvgR", "3"); setBook("exLoss", "1"); setBook("exN", "10");
  ok(/\+0,08R/.test(book.window.document.getElementById("exOut").textContent), "Erwartungswert +0,08R");
  setBook("exWin", "22.2");
  ok(/3,50R/.test(book.window.document.getElementById("exOut").textContent) && /8,1 %/.test(book.window.document.getElementById("exOut").textContent), "Break-even 3,50R und Serie 8,1 %");
  book.window.close();
  ok(p.d.querySelectorAll(".ml-check").length === 19 && /0 \/ 19/.test(p.t("mlCheckStatus")), "ml-check 19");
  ok(p.d.querySelectorAll(".qq-check").length === 15 && /0 \/ 15/.test(p.t("qqCheckStatus")), "qq-check 15");
  p.click("#momLukPullbackBtn");
  ok(p.$("#momAdr20").value === "5" && p.$("#momDv").value === "300" && p.$("#momAvgVol").value === "500000", "Martin Pullback setzt ADR, Umsatz und Volumen");
  ok(/Universum \d+ Titel/.test(p.t("momCount")) && Number((p.t("momCount").match(/Universum (\d+)/) || [])[1]) > 40, "Momentum: Universum kommt aus data.json, nicht nur aus den 40 Opportunities");
  ok([...p.d.querySelectorAll("#momTable tbody tr")].some((tr) => tr.cells[7] && tr.cells[7].textContent !== "—"), "Momentum: ADR-Spalte ist gefüllt");
  p.click("#momLukeBtn");
  ok(!/^0 Treffer/.test(p.t("momCount")), "Martin Leader findet Titel mit Umsatz und Volumen");
  p.click("#momQulla3mBtn");
  ok(p.$("#momAdr20").value === "5" && p.$("#momRs").value === "90", "3M-Leader setzt ADR 5 und RS 90");
  p.click("#oppFilters [data-filter='laggards']");
  ok([...p.d.querySelectorAll("#opportunitiesTable tbody tr")].some((tr) => /Laggard/.test(tr.textContent)), "Laggards-Filter zeigt schwache Titel");
  const detailLink = p.$("#screenerTable [data-detail]");
  ok(!!detailLink, "Screener-Ticker ist anklickbar");
  if (detailLink) { p.click(detailLink); ok(!p.$("#tickerDetail").hidden && /EMA9/.test(p.t("tickerDetailBody")), "Detailseite zeigt Setup und Fundamentaldaten"); }
  ok(p.d.querySelectorAll("#cryptoScanTable tbody tr").length >= 30, "Krypto-Screener zeigt mindestens 30 Coins");
  ok(p.d.querySelectorAll("#macroTiles .tile").length >= 4, "Marktlage zeigt Kacheln");
  ok(p.d.querySelectorAll("#cryptoAssets .crypto-asset").length >= 12, "Krypto-Desk zeigt BTC, ETH und Altcoins");
  ok(/Keine Anlageberatung/.test(p.t("cryptoBriefSummary")) && p.d.querySelectorAll("#cryptoNews article").length >= 1, "Krypto-Tageslage zeigt Einordnung und Schlagzeilen");
  ok(/MVRV/.test(p.t("cryptoOnchainSummary")) && p.d.querySelectorAll("#cryptoOnchainTiles .tile").length >= 6 && /Wallet-Kohorten/.test(p.t("cryptoOnchainGaps")), "Krypto-On-Chain zeigt MVRV, Kacheln und fehlende Quellen");
  ok(!p.d.querySelector("details.play-long") && !!p.d.querySelector('a[href="playbook-martin.html"]'), "Playbook-Texte liegen auf eigenen Seiten");
  p.click("#momBaseBtn");
  ok(/Base|Treffer|Titel/.test(p.t("momCount")), "Enge-Base-Preset läuft");
  const missing = await boot(null);
  ok(!!missing.$('a[href="playbook-martin.html"]') && !!missing.$("#mlCheckStatus") && /Daten nicht erreichbar|nicht erreichbar|Platzhalter|Keine data.json/.test(missing.t("mlBoard") + missing.d.body.textContent), "Karten ohne data.json");
  missing.w.close();
  const demo = await boot(live(), null, null, "http://localhost/?demo=1");
  ok(!!demo.$('a[href="playbook-qulla.html"]') && !!demo.$("#qqChecklist") && !!demo.$("#mlBoard"), "Playbook-Links und Checklisten im Demo");
  demo.w.close();
  console.log(`DOM-SMOKE OK (${n} Prüfungen)`); process.exit(0);
})().catch((e) => { console.error("FAIL:", e.message); process.exit(1); });
