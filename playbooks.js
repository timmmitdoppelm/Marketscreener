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

function frame(ctx, w, h, left, min, max, xTicks, yText) {
  ctx.font = "10px sans-serif";
  for (let i = 0; i <= 4; i++) {
    const label = yText(min + (max - min) * i / 4);
    const measured = typeof ctx.measureText === "function" ? ctx.measureText(label) : null;
    left = Math.max(left, Math.ceil((measured && Number.isFinite(measured.width) ? measured.width : label.length * 6) + 12));
  }
  const right = w - 10, top = 12, bottom = h - 28;
  const yOf = (value) => top + (1 - (value - min) / (max - min || 1)) * (bottom - top);
  ctx.strokeStyle = "#2a2a32"; ctx.fillStyle = "#8a8a99"; ctx.lineWidth = 1; ctx.font = "10px sans-serif";
  for (let i = 0; i <= 4; i++) {
    const value = min + (max - min) * i / 4;
    const y = yOf(value);
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.textAlign = "right"; ctx.fillText(yText(value), left - 4, y + 3);
  }
  let lastLabel = -Infinity;
  xTicks.forEach((tick, i) => {
    const x = left + tick.t * (right - left);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    const measured = typeof ctx.measureText === "function" ? ctx.measureText(tick.label) : null;
    const width = measured && Number.isFinite(measured.width) ? measured.width : tick.label.length * 6;
    const align = i === 0 ? "left" : i === xTicks.length - 1 ? "right" : "center";
    const start = align === "left" ? x : align === "right" ? x - width : x - width / 2;
    if (start < lastLabel + 6) return;
    ctx.textAlign = align;
    ctx.fillText(tick.label, x, h - 8);
    lastLabel = start + width;
  });
  return { yOf, left, right, top, bottom };
}

function drawCharts() {
  const accent = "#6ee7b7", blue = "#60a5fa", gold = "#e5c07b", muted = "#8a8a99";
  paint(document.getElementById("mlUsicChart"), 220, (ctx, w, h) => {
    const bars = [...LUK_USIC_2025.map((r) => ({ ...r, color: accent })), ...LUK_USIC_2026.map((r) => ({ ...r, color: blue }))];
    const max = Math.max(...bars.map((b) => b.v)) * 1.08;
    const left = 42, gap = 6;
    const plot = frame(ctx, w, h, left, 0, max, bars.map((b, i) => ({ t: (i + 0.5) / bars.length, label: b.m })), (value) => Math.round(value).toLocaleString("de-DE"));
    const bw = (plot.right - left - gap * bars.length) / bars.length;
    bars.forEach((b, i) => {
      const x = left + gap + i * (bw + gap);
      const y = plot.yOf(b.v);
      ctx.fillStyle = b.color; ctx.fillRect(x, y, bw, Math.max(1, plot.bottom - y));
    });
  });
  paint(document.getElementById("mlStopChart"), 220, (ctx, w, h) => {
    const gains = [{ g: 25, color: muted }, { g: 50, color: accent }, { g: 75, color: gold }];
    const left = 36, maxR = 75 / 0.75;
    const plot = frame(ctx, w, h, left, 0, maxR, [1, 2, 4, 6, 8].map((s) => ({ t: (s - 0.75) / (8 - 0.75), label: String(s) })), (value) => value.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " R");
    const xOf = (s) => left + (s - 0.75) / (8 - 0.75) * (plot.right - left);
    gains.forEach(({ g, color }) => {
      ctx.strokeStyle = color; ctx.beginPath();
      for (let s = 0.75, i = 0; s <= 8.01; s += 0.25, i++) { const x = xOf(s), y = plot.yOf(g / s); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    });
  });
  paint(document.getElementById("qqMilestoneChart"), 220, (ctx, w, h) => {
    const left = 58;
    const logs = QQ_MILESTONES.map((p) => Math.log10(p.v));
    const min = Math.min(...logs), max = Math.max(...logs);
    const plot = frame(ctx, w, h, left, min, max, QQ_MILESTONES.map((p, i) => ({ t: i / (QQ_MILESTONES.length - 1), label: p.t })), (value) => {
      const amount = Math.pow(10, value);
      return amount >= 1e6 ? (amount / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " Mio" : Math.round(amount / 1e3).toLocaleString("de-DE") + " Tsd";
    });
    const xOf = (i) => left + i / (QQ_MILESTONES.length - 1) * (plot.right - left);
    ctx.strokeStyle = accent; ctx.beginPath();
    QQ_MILESTONES.forEach((p, i) => { const x = xOf(i), y = plot.yOf(Math.log10(p.v)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.fillStyle = accent;
    QQ_MILESTONES.forEach((p, i) => { ctx.beginPath(); ctx.arc(xOf(i), plot.yOf(Math.log10(p.v)), 3, 0, Math.PI * 2); ctx.fill(); });
  });
  paint(document.getElementById("qqExpectancyChart"), 220, (ctx, w, h) => {
    const rates = [{ p: 0.222, color: muted }, { p: 0.27, color: accent }, { p: 0.35, color: gold }];
    const left = 40;
    const minE = 0.222 * 1 - 0.778, maxE = 0.35 * 8 - 0.65;
    const plot = frame(ctx, w, h, left, minE, maxE, [1, 2, 4, 6, 8].map((r) => ({ t: (r - 1) / 7, label: String(r) })), (value) => value.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " R");
    const xOf = (r) => left + (r - 1) / 7 * (plot.right - left);
    rates.forEach(({ p, color }) => {
      ctx.strokeStyle = color; ctx.beginPath();
      for (let r = 1; r <= 8.01; r += 0.25) { const x = xOf(r), y = plot.yOf(p * r - (1 - p)); if (r === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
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
