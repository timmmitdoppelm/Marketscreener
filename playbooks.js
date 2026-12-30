try {
  if (sessionStorage.getItem("pulse_gate_ok") !== "1") location.replace("./");
} catch (_) {}

const LUK_USIC_2025 = [{ m: "Aug", v: 260.3 }, { m: "Sep", v: 581.0 }, { m: "Okt", v: 841.5 }, { m: "Nov", v: 1358.2 }, { m: "Dez", v: 969.8 }];
const LUK_USIC_2026 = [{ m: "Jul", v: 868.6 }, { m: "Aug", v: 844.5 }, { m: "Sep", v: 785.8 }, { m: "Okt", v: 2115.4 }];
const QQ_MILESTONES = [{ t: "2011", v: 5e3 }, { t: "Jan 2020", v: 3.5e6 }, { t: "Dez 2020", v: 36e6 }, { t: "Nov 2021", v: 105e6 }, { t: "Mitte 2022", v: 45e6 }];

function paint(canvas, height, draw) {
  if (!canvas) return;
  const width = canvas.getBoundingClientRect().width;
  if (width < 24) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = "100%";
  canvas.style.height = height + "px";
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
}

function drawCharts() {
  const accent = "#6ee7b7", blue = "#60a5fa", gold = "#e5c07b", muted = "#8a8a99", grid = "#2a2a32";
  paint(document.getElementById("mlUsicChart"), 200, (ctx, w, h) => {
    const bars = [...LUK_USIC_2025.map((r) => ({ ...r, color: accent })), ...LUK_USIC_2026.map((r) => ({ ...r, color: blue }))];
    const max = Math.max(...bars.map((b) => b.v));
    const left = 36, bottom = 36, top = 12, gap = 6;
    const bw = (w - left - 8 - gap * bars.length) / bars.length;
    ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, h - bottom); ctx.lineTo(w - 4, h - bottom); ctx.stroke();
    bars.forEach((b, i) => {
      const x = left + gap + i * (bw + gap);
      const bh = (b.v / max) * (h - bottom - top);
      ctx.fillStyle = b.color; ctx.fillRect(x, h - bottom - bh, bw, bh);
      ctx.fillStyle = muted; ctx.font = "11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(b.m, x + bw / 2, h - bottom + 14);
    });
  });
  paint(document.getElementById("mlStopChart"), 200, (ctx, w, h) => {
    const gains = [{ g: 25, color: muted }, { g: 50, color: accent }, { g: 75, color: gold }];
    const left = 32, bottom = 28, top = 12, right = 8;
    const xOf = (s) => left + (s - 0.75) / (8 - 0.75) * (w - left - right);
    const yOf = (r) => top + (1 - r / (75 / 0.75)) * (h - bottom - top);
    ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, h - bottom); ctx.lineTo(w - right, h - bottom); ctx.stroke();
    gains.forEach(({ g, color }) => {
      ctx.strokeStyle = color; ctx.beginPath();
      for (let s = 0.75, i = 0; s <= 8.01; s += 0.25, i++) { const x = xOf(s), y = yOf(g / s); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    });
  });
  paint(document.getElementById("qqMilestoneChart"), 200, (ctx, w, h) => {
    const left = 52, bottom = 28, top = 12, right = 36;
    const logs = QQ_MILESTONES.map((p) => Math.log10(p.v));
    const min = Math.min(...logs), max = Math.max(...logs);
    const xOf = (i) => left + i / (QQ_MILESTONES.length - 1) * (w - left - right);
    const yOf = (v) => top + (1 - (Math.log10(v) - min) / (max - min)) * (h - bottom - top);
    ctx.strokeStyle = accent; ctx.beginPath();
    QQ_MILESTONES.forEach((p, i) => { const x = xOf(i), y = yOf(p.v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  });
  paint(document.getElementById("qqExpectancyChart"), 200, (ctx, w, h) => {
    const rates = [{ p: 0.222, color: muted }, { p: 0.27, color: accent }, { p: 0.35, color: gold }];
    const left = 32, bottom = 28, top = 12, right = 8;
    const minE = 0.222 * 1 - 0.778, maxE = 0.35 * 8 - 0.65;
    const xOf = (r) => left + (r - 1) / 7 * (w - left - right);
    const yOf = (e) => top + (1 - (e - minE) / (maxE - minE)) * (h - bottom - top);
    ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(left, yOf(0)); ctx.lineTo(w - right, yOf(0)); ctx.stroke();
    rates.forEach(({ p, color }) => {
      ctx.strokeStyle = color; ctx.beginPath();
      for (let r = 1; r <= 8.01; r += 0.25) { const x = xOf(r), y = yOf(p * r - (1 - p)); if (r === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    });
  });
}

function expectancy() {
  const out = document.getElementById("exOut");
  if (!out) return;
  const p = (parseFloat(document.getElementById("exWin")?.value) || 0) / 100;
  const w = parseFloat(document.getElementById("exAvgR")?.value) || 0;
  const lossRaw = document.getElementById("exLoss")?.value;
  const loss = lossRaw === "" || lossRaw == null ? 1 : (parseFloat(lossRaw) || 0);
  const n = parseInt(document.getElementById("exN")?.value, 10) || 10;
  const e = p * w - (1 - p) * loss;
  const be = p > 0 ? ((1 - p) * loss) / p : null;
  const num = (v, d) => v.toFixed(d).replace(".", ",");
  out.textContent = "Erwartungswert " + (e >= 0 ? "+" : "") + num(e, 2) + "R · Break-even " + (be == null ? "—" : num(be, 2) + "R") + " · P(" + n + " Verluste) " + num(Math.pow(1 - p, n) * 100, 1) + " %";
}

function lukRisk() {
  const out = document.getElementById("rkOut");
  const implied = document.getElementById("rkImplied");
  if (!out) return;
  const num = (id) => parseFloat(document.getElementById(id)?.value) || 0;
  const pct = (v) => v.toFixed(2).replace(".", ",") + " %";
  out.textContent = "Geplant: " + pct(num("rkPos") * num("rkStop") / 100) + " des Kontos · bei Gap: " + pct(num("rkPos") * num("rkGap") / 100);
  if (!implied) return;
  const stop = num("rkStop"), risk = num("rkRisk");
  if (!(stop > 0)) { implied.textContent = "Aus Risiko und Stop ergibt sich eine Position von —"; return; }
  const pos = risk / stop * 100;
  let note = "Aus Risiko und Stop ergibt sich eine Position von " + pos.toFixed(1).replace(".", ",") + " % des Kontos";
  if (pos > 35) note += " · über 35 % (Luk-Short-Cap, C)";
  else if (pos > 30) note += " · über 30 % overnight (Qullamaggie, P)";
  implied.textContent = note;
}
["rkPos", "rkStop", "rkGap", "rkRisk"].forEach((id) => document.getElementById(id)?.addEventListener("input", lukRisk));
lukRisk();
["exWin", "exAvgR", "exLoss", "exN"].forEach((id) => document.getElementById(id)?.addEventListener("input", expectancy));
expectancy();
drawCharts();
window.addEventListener("resize", drawCharts);
