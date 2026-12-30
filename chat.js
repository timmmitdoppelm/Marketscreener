// Chat erst beim Öffnen laden. Der erste Teil kommt aus data.json.
// Mit Gemini-Key folgt ein kurzer Modell-Hinweis, ohne eigenen Kursabruf.

const STOP = new Set("und der die das ist hat wie was ein eine fuer für mit von auf ich wir den dem des im am zu ob ja nein noch auch nur mal sehr hier dort dann wenn weil oder aber nicht kein keine keinen nach bei zum zur vom ins ans über uber unter aus vor seit bis ohne durch gegen mehr viel alle diese dieser dieses thema themen screener regime health index kaufzone einstieg bitcoin aktie gibt stehen steht sind seid kann können welche zeig liste".split(/\s+/));
const STATUS = { Emerging: "aufkommend", Active: "aktiv", Fading: "nachlassend" };
const COMP = { Breadth: "Breite", Momentum: "Momentum", Narratives: "Narrative", "ETF-Breadth": "ETF-Breite" };

function text(value) {
  return { type: "text", text: value };
}

function stamp(iso) {
  const time = Date.parse(iso || "");
  if (!Number.isFinite(time)) return "ohne Zeitstempel";
  return new Date(time).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " Uhr Berlin";
}

function num(value, digits) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function generatedOf(pack) {
  return pack.generated || pack.meta?.generated || "";
}

function build(pack) {
  const by = new Map();
  const take = (row, from) => {
    const ticker = String(row?.ticker || row?.symbol || "").toUpperCase();
    if (!ticker) return;
    const rec = by.get(ticker) || { ticker, name: "", close: null, rs: null, atrExt: null, dist: null, theme: "", quality: "", structure: [] };
    if (row.name && !rec.name) rec.name = String(row.name);
    if (row.close != null) rec.close = row.close;
    else if (row.price != null && rec.close == null) rec.close = row.price;
    if (row.rs1m != null) rec.rs = row.rs1m;
    else if (row.rs != null && rec.rs == null) rec.rs = row.rs;
    if (row.atrExt != null) rec.atrExt = row.atrExt;
    const dist = row.distEma20 ?? row.distEma21;
    if (dist != null) rec.dist = dist;
    if (row.narrative && !rec.theme) rec.theme = String(row.narrative);
    if (row.quality) rec.quality = String(row.quality);
    if (Array.isArray(row.structure) && row.structure.length) rec.structure = row.structure.map(String);
    rec.from = rec.from ? rec.from + ", " + from : from;
    by.set(ticker, rec);
  };
  (pack.screener || []).forEach((row) => take(row, "Screener"));
  (pack.opportunities || []).forEach((row) => take(row, "Opportunities"));
  (pack.universe || []).forEach((row) => take(row, "Universum"));
  return { list: [...by.values()], pack };
}

function findRecords(index, question) {
  const low = question.toLowerCase();
  const words = new Set((low.match(/[a-z0-9]{2,}/g) || []).filter((word) => !STOP.has(word)));
  // G24.DE darf nicht als Deere (DE) gelesen werden, der Punkt trennt sonst das Suffix.
  const symbols = new Set(low.match(/[a-z0-9]+(?:[.-][a-z0-9]+)+/g) || []);
  const exact = [];
  const named = [];
  const seen = new Set();
  const heads = [];
  for (const rec of index.list) {
    const ticker = rec.ticker.toLowerCase();
    const head = (rec.name || "").toLowerCase().split(",")[0].trim();
    const suffixOnly = [...symbols].some((symbol) => symbol !== ticker && (symbol.endsWith("." + ticker) || symbol.endsWith("-" + ticker)));
    if ((symbols.has(ticker) || words.has(ticker)) && !STOP.has(ticker) && !suffixOnly) {
      exact.push(rec);
      seen.add(rec.ticker);
    }
    if (head.length >= 5) heads.push({ rec, head, first: head.split(/\s+/)[0] || "" });
  }
  for (const item of heads) {
    if (seen.has(item.rec.ticker)) continue;
    if (low.includes(item.head)) {
      named.push(item.rec);
      seen.add(item.rec.ticker);
    }
  }
  const firstCount = new Map();
  for (const item of heads) firstCount.set(item.first, (firstCount.get(item.first) || 0) + 1);
  for (const item of heads) {
    if (seen.has(item.rec.ticker) || item.first.length < 5 || !words.has(item.first) || firstCount.get(item.first) !== 1) continue;
    named.push(item.rec);
    seen.add(item.rec.ticker);
  }
  return { exact: exact.slice(0, 3), named: named.slice(0, 3) };
}

function zoneSentence(rec) {
  const nearAtr = rec.atrExt <= 5;
  const nearEma = Math.abs(rec.dist) <= 3;
  if (nearAtr && nearEma) return "Ja. Nach den Regeln dieser Seite ist das einstiegsnah: die ATR-Extension liegt bei höchstens 5 und der Abstand zur EMA20 innerhalb von 3 %.";
  if (rec.atrExt > 8) return "Nein. Nach den Regeln dieser Seite ist das gedehnt, weil die ATR-Extension über 8 liegt. Das ist kein frischer Einstieg.";
  if (nearAtr) return "Nur teils. Die ATR-Extension liegt bei höchstens 5, der Abstand zur EMA20 aber außerhalb von 3 %. Nach den Regeln dieser Seite ist das nicht zugleich einstiegsnah.";
  if (nearEma) return "Nur teils. Der Abstand zur EMA20 liegt innerhalb von 3 %, die ATR-Extension aber über 5. Nach den Regeln dieser Seite ist das nicht zugleich einstiegsnah.";
  return "Nein. Nach den Regeln dieser Seite ist das nicht einstiegsnah: die ATR-Extension liegt über 5 und der Abstand zur EMA20 außerhalb von 3 %.";
}

function regimeLine(pack) {
  const regime = pack.regime || {};
  const parts = (regime.components || []).map((part) => (COMP[part.name] || part.name) + " " + num(part.value, 0)).join(", ");
  return "Das Regime steht auf " + num(regime.score, 0) + " (" + (regime.state || "—") + ")" + (parts ? ": " + parts : "") + ". Es steuert die Positionsgröße, nicht den einzelnen Einstieg.";
}

function dataSource(pack, tags) {
  const ordered = [...new Set(tags)].sort((a, b) => a.localeCompare(b, "de"));
  const where = ordered.length ? " " + ordered.join(" · ") : "";
  return { type: "source", text: "Quelle: Datenstand" + where + ", " + stamp(generatedOf(pack)) + ". Keine Anlageberatung." };
}

function tickerParts(records, pack) {
  const parts = [];
  const tags = ["04 Regime"];
  for (const rec of records) {
    const who = rec.name ? rec.ticker + " (" + rec.name + ")" : rec.ticker;
    parts.push(text(who + "."));
    if (rec.atrExt == null || rec.dist == null) {
      parts.push(text(rec.ticker + " hat im Screener keine ATR-Extension und keinen EMA-Abstand. Eine Einstiegszone nach den Regeln dieser Seite nenne ich deshalb nicht."));
    } else {
      tags.push("08 Screener");
      const theme = rec.theme ? ", Thema " + rec.theme : "";
      parts.push(text("Screener: Schluss " + num(rec.close, 2) + ", RS " + num(rec.rs, 0) + ", ATR-Extension " + num(rec.atrExt, 1) + ", Abstand zur EMA20 " + num(rec.dist, 1) + " %" + theme + "."));
      parts.push(text(zoneSentence(rec)));
    }
    if (rec.quality || rec.structure.length) {
      tags.push("07 Opportunities");
      const bits = [];
      if (rec.quality) bits.push("Qualität " + rec.quality);
      if (rec.structure.length) bits.push("Struktur " + rec.structure.join(", "));
      parts.push(text("In Opportunities: " + bits.join(", ") + "."));
    }
  }
  parts.push(text(regimeLine(pack)));
  parts.push(dataSource(pack, tags));
  return parts;
}

function ruleParts(pack) {
  return [
    text("Eine Kaufzone ist hier keine Empfehlung. Einstiegsnah heißt auf dieser Seite: ATR-Extension höchstens 5 und Abstand zur EMA20 innerhalb von 3 %. Über 8 bei der ATR-Extension gilt als gedehnt."),
    text(regimeLine(pack)),
    dataSource(pack, ["08 Screener"]),
  ];
}

function nearParts(index) {
  const rows = index.list.filter((rec) => rec.atrExt != null && rec.dist != null && rec.atrExt <= 5 && Math.abs(rec.dist) <= 3);
  const line = rows.length
    ? "Einstiegsnah nach den Regeln dieser Seite: " + rows.map((rec) => rec.ticker).join(", ") + "."
    : "Im aktuellen Screener ist kein Titel zugleich einstiegsnah (ATR-Extension höchstens 5 und Abstand zur EMA20 innerhalb von 3 %).";
  return [text(line), text(regimeLine(index.pack)), dataSource(index.pack, ["04 Regime", "08 Screener"])];
}

function themeParts(index, question) {
  const narratives = index.pack.narratives || [];
  const low = question.toLowerCase();
  const matched = narratives.filter((item) => item.name && low.includes(String(item.name).toLowerCase()));
  const list = matched.length ? matched : narratives;
  if (!list.length) return [text("Im Datenstand stehen keine Narrative."), dataSource(index.pack, ["06 Narratives"])];
  const lines = list.slice(0, 8).map((item) => {
    const leaders = (item.leaders || []).slice(0, 3).join(", ");
    return item.name + ": " + (STATUS[item.status] || item.status || "—") + ", Stärke " + num(item.strength, 0) + ", " + num(item.members, 0) + " Namen" + (leaders ? ", vorne " + leaders : "") + ".";
  });
  return [text(lines.join(" ")), dataSource(index.pack, ["06 Narratives"])];
}

function healthParts(pack) {
  const health = pack.health || {};
  const mods = (health.modifiers || []).join(", ");
  return [
    text("Index Health steht auf " + num(health.score, 0) + " (" + (health.state || "—") + ")" + (mods ? ", Hinweis " + mods : "") + "."),
    dataSource(pack, ["05 Index Health"]),
  ];
}

function wordsOf(question) {
  return " " + String(question).toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").replace(/\s+/g, " ").trim() + " ";
}

function has(words, ...phrases) {
  return phrases.some((phrase) => words.includes(" " + phrase + " "));
}

function localParts(index, question) {
  const low = question.toLowerCase();
  const words = wordsOf(question);
  const found = findRecords(index, question);
  const definition = has(words, "was ist", "was bedeutet", "wer ist", "wer war");
  const records = (definition ? found.exact : found.exact.concat(found.named)).slice(0, 3);
  if (records.length) return tickerParts(records, index.pack);
  const entry = has(words, "kaufzone", "einstieg", "einstiegsnah", "gedehnt", "atr extension");
  const list = has(words, "welche", "liste", "zeig", "screener");
  if (entry && has(words, "was ist", "was bedeutet", "regel")) return ruleParts(index.pack);
  if (has(words, "index health", "indexhealth", "marktgesundheit")) return healthParts(index.pack);
  if (has(words, "regime", "marktlage", "risk on", "risk off")) return [text(regimeLine(index.pack)), dataSource(index.pack, ["04 Regime"])];
  if (has(words, "narrativ", "narrative", "themen", "thema") || (index.pack.narratives || []).some((item) => item.name && low.includes(String(item.name).toLowerCase()))) return themeParts(index, question);
  if (entry && list) return nearParts(index);
  if (entry) {
    return [text("Dazu habe ich im Datenstand keinen passenden Titel. Eine Einstiegszone gibt es hier nur für Namen aus dem Screener, und nur nach den Regeln dieser Seite."), dataSource(index.pack, ["08 Screener"])];
  }
  return null;
}

export function localAnswer(pack, question) {
  const parts = localParts(build(pack || {}), String(question || ""));
  if (!parts) return null;
  return parts.map((part) => part.text).join("\n");
}

function clip(value) {
  const clean = String(value).replace(/\s+/g, " ").trim();
  if (clean.length <= 700) return clean;
  const cut = clean.slice(0, 700);
  const dot = cut.lastIndexOf(". ");
  return (dot > 400 ? cut.slice(0, dot + 1) : cut) + " …";
}

export const MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite" },
  { id: "gemini-flash-lite-latest", label: "Gemini Flash-Lite" },
];
export const MODEL = MODELS[0].id;
const GEMINI_KEY = /^[A-Za-z0-9._-]{20,200}$/;
const MODEL_RULES = "Du ergänzt auf Deutsch in höchstens 90 Wörtern, was eine Websuche zur Frage hergibt. Die Datenstand-Fakten sind schon gezeigt und gelten. Widersprich ihnen nicht und erfinde keine Kaufzone. Keine Anlageberatung und keine HTML-Tags. Wenn die Suche nichts Belastbares findet, sag das in einem Satz.";
const MODEL_ONLY_RULES = "Du ergänzt auf Deutsch in höchstens 90 Wörtern aus deinem Modellwissen, ohne eine Websuche. Die Datenstand-Fakten sind schon gezeigt und gelten. Widersprich ihnen nicht und erfinde keine Kaufzone. Sag in einem Satz, dass keine aktuelle Websuche vorliegt. Keine Anlageberatung und keine HTML-Tags.";

function webSource(label) {
  return { type: "source", text: "Quelle: Internet · " + label + ". Keine Anlageberatung." };
}

function plainSource(label, limit) {
  const why = limit
    ? "In der kostenlosen Stufe ist die Google-Suche nicht enthalten."
    : "Die Websuche war gerade nicht erreichbar.";
  return { type: "source", text: "Quelle: " + label + ", ohne Websuche. " + why + " Keine Anlageberatung." };
}

function httpsLink(uri, title) {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== "https:" || /[<>]/.test(parsed.href)) return null;
    const label = String(title || parsed.hostname).replace(/\s+/g, " ").trim().slice(0, 80);
    if (!label || /[<>]/.test(label)) return null;
    return { type: "link", href: parsed.href, label };
  } catch { return null; }
}

function modelError(status) {
  const error = new Error("HTTP " + status);
  error.code = status === 429 ? "limit" : (status === 400 || status === 401 || status === 403 ? "key" : "http");
  return error;
}

function readModel(payload, source) {
  const candidate = payload && Array.isArray(payload.candidates) ? payload.candidates[0] : null;
  const chunks = candidate && candidate.content && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
  const answer = chunks.filter((part) => part && part.thought !== true && typeof part.text === "string").map((part) => part.text).join(" ").trim();
  const links = [];
  const grounding = candidate && candidate.groundingMetadata && Array.isArray(candidate.groundingMetadata.groundingChunks) ? candidate.groundingMetadata.groundingChunks : [];
  for (const chunk of grounding) {
    if (links.length >= 3) break;
    const web = chunk && chunk.web;
    const link = web && httpsLink(web.uri, web.title);
    if (link && !links.some((item) => item.href === link.href)) links.push(link);
  }
  return [text(answer ? clip(answer) : "Dazu gibt es keine kurze Ergänzung."), source(), ...links];
}

function stopped(error) {
  return error?.name === "AbortError" || error?.code === "key";
}

function timedOut(error) {
  return error?.name === "TimeoutError" || error?.code === "timeout";
}

async function askModel({ model, cleanKey, question, dataText, signal, search, limit }) {
  const timeout = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(8000) : null;
  const limited = timeout && signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : (signal || timeout);
  const body = {
    systemInstruction: { parts: [{ text: search ? MODEL_RULES : MODEL_ONLY_RULES }] },
    contents: [{ role: "user", parts: [{ text: "Frage: " + question.trim().slice(0, 240) + "\n\nDatenstand, schon angezeigt:\n" + dataText.slice(0, 1800) }] }],
    generationConfig: { maxOutputTokens: 700, temperature: 0.2 },
  };
  if (search) body.tools = [{ google_search: {} }];
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model.id + ":generateContent", {
    method: "POST",
    signal: limited,
    headers: { "Content-Type": "application/json", "x-goog-api-key": cleanKey },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw modelError(response.status);
  return readModel(await response.json(), () => (search ? webSource(model.label) : plainSource(model.label, limit)));
}

export async function internetAnswer({ question, dataText, key, signal, cache }) {
  const cleanKey = String(key || "").trim();
  if (!GEMINI_KEY.test(cleanKey)) {
    return [text("Ohne Gemini-Key kann ich das Internet nicht fragen. Den Key speicherst du unter API-Einstellungen, nur in diesem Browser."), { type: "source", text: "Quelle: Internet" }];
  }
  const cacheKey = question.trim().toLowerCase() + "\n" + dataText;
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  let allowSearch = true;
  let last = null;
  for (const model of MODELS) {
    if (allowSearch) {
      try {
        const found = await askModel({ model, cleanKey, question, dataText, signal, search: true, limit: false });
        cache.set(cacheKey, found);
        return found;
      } catch (error) {
        if (stopped(error) || timedOut(error)) throw timedOut(error) ? Object.assign(new Error("timeout"), { code: "timeout" }) : error;
        if (error?.code === "limit") allowSearch = false;
        last = error;
      }
    }
    try {
      const found = await askModel({ model, cleanKey, question, dataText, signal, search: false, limit: !allowSearch });
      cache.set(cacheKey, found);
      return found;
    } catch (error) {
      if (stopped(error) || timedOut(error)) throw timedOut(error) ? Object.assign(new Error("timeout"), { code: "timeout" }) : error;
      last = error;
    }
  }
  throw last;
}

function render(article, parts) {
  article.replaceChildren();
  for (const part of parts) {
    if (part.href) {
      const link = document.createElement("a");
      link.href = part.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = part.label;
      article.appendChild(link);
    } else {
      const paragraph = document.createElement("p");
      if (part.type === "source") paragraph.className = "chat-src";
      paragraph.textContent = part.text;
      article.appendChild(paragraph);
    }
  }
}

export function mountChat(panel, packOrGet, getKey) {
  const packOf = typeof packOrGet === "function" ? packOrGet : () => packOrGet;
  const keyOf = typeof getKey === "function" ? getKey : () => "";
  const cache = new Map();
  const log = panel.querySelector("#chatLog");
  const form = panel.querySelector("#chatForm");
  const input = panel.querySelector("#chatInput");
  const open = document.getElementById("chatOpen");
  let ctrl = null;
  let gen = 0;
  const push = (role, parts) => {
    const article = document.createElement("article");
    article.className = "chat-msg " + role;
    render(article, parts);
    log.appendChild(article);
    log.scrollTop = log.scrollHeight;
    return article;
  };
  push("bot", [text("Jede Antwort hat zwei Teile: den Datenstand dieser Seite und eine Ergänzung aus dem Internet. Die Quelle steht jeweils darunter. Keine Anlageberatung.")]);
  const close = () => {
    panel.hidden = true;
    if (open) {
      open.setAttribute("aria-expanded", "false");
      open.focus();
    }
  };
  panel.querySelector("#chatClose")?.addEventListener("click", close);
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim().slice(0, 240);
    if (!question) return;
    input.value = "";
    const mine = ++gen;
    ctrl?.abort();
    ctrl = new AbortController();
    push("user", [text(question)]);
    const pack = packOf() || {};
    const local = localParts(build(pack), question) || [text("Dazu steht im Datenstand nichts Konkretes."), dataSource(pack, [])];
    push("bot", local);
    const pending = push("bot", [text("Ich frage das Internet …")]);
    try {
      const found = await internetAnswer({
        question,
        dataText: local.filter((part) => part.type === "text").map((part) => part.text).join("\n"),
        key: keyOf(),
        signal: ctrl.signal,
        cache,
      });
      if (mine !== gen) return;
      render(pending, found);
    } catch (error) {
      if (mine !== gen || error?.name === "AbortError") {
        pending.remove();
        return;
      }
      const note = error?.code === "key"
        ? "Der Gemini-Key wurde abgelehnt. Prüfe ihn in den API-Einstellungen."
        : error?.code === "limit"
          ? "Das Modell-Limit ist gerade erreicht. Der Datenstand oben bleibt gültig."
          : error?.code === "timeout"
            ? "Das Modell hat nicht rechtzeitig geantwortet. Der Datenstand oben bleibt gültig."
            : "Das Internet-Modell ist gerade nicht erreichbar. Der Datenstand oben bleibt gültig.";
      render(pending, [text(note), { type: "source", text: "Quelle: Internet" }]);
    }
  });
}
