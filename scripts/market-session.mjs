// Eine 23/5-Session-Logik für Verify und den update-data-Workflow.
// Aktiv: So 21:00 ET – Fr 20:00 ET, außer an einem vollen NYSE-Feiertag und
// in der Nacht davor. Samstag ganz zu. Die tägliche Pause 20:00–21:00 bleibt
// „Handelswoche“ (Datenlauf darf laufen); die UI zeigt sie separat als Pause.
import fs from "node:fs";
import { pathToFileURL } from "node:url";

function ymdUTC(date) {
  return date.toISOString().slice(0, 10);
}

function nthWeekday(year, month, weekday, n) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const delta = (weekday - first.getUTCDay() + 7) % 7;
  return ymdUTC(new Date(Date.UTC(year, month - 1, 1 + delta + (n - 1) * 7)));
}

function lastWeekday(year, month, weekday) {
  const last = new Date(Date.UTC(year, month, 0));
  last.setUTCDate(last.getUTCDate() - (last.getUTCDay() - weekday + 7) % 7);
  return ymdUTC(last);
}

function observed(year, month, day, saturday = "friday") {
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  if (weekday === 6) {
    if (saturday === "none") return null;
    date.setUTCDate(date.getUTCDate() - 1);
  } else if (weekday === 0) date.setUTCDate(date.getUTCDate() + 1);
  return ymdUTC(date);
}

function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymdUTC(new Date(Date.UTC(year, month - 1, day)));
}

function goodFriday(year) {
  const easter = new Date(easterSunday(year) + "T00:00:00Z");
  easter.setUTCDate(easter.getUTCDate() - 2);
  return ymdUTC(easter);
}

export function nyseHolidays(start = 2026, end = 2032) {
  const days = [];
  for (let year = start; year <= end; year++) {
    // Neujahr an einem Samstag bleibt ohne Freitag davor. Weihnachten, 4. Juli und Juneteenth werden vorgezogen.
    const newYear = observed(year, 1, 1, "none");
    if (newYear) days.push(newYear);
    days.push(
      nthWeekday(year, 1, 1, 3),
      nthWeekday(year, 2, 1, 3),
      goodFriday(year),
      lastWeekday(year, 5, 1),
      observed(year, 6, 19),
      observed(year, 7, 4),
      nthWeekday(year, 9, 1, 1),
      nthWeekday(year, 11, 4, 4),
      observed(year, 12, 25)
    );
  }
  return [...new Set(days)].sort();
}

export const HOL = new Set(nyseHolidays());

export function nyParts(d = new Date()) {
  const pt = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((p) => [p.type, p.value])
  );
  const day = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[pt.weekday];
  const mins = +pt.hour * 60 + +pt.minute;
  return { ymd: `${pt.year}-${pt.month}-${pt.day}`, day, mins };
}

/** Kalenderdatum in New York, YYYY-MM-DD. Nicht UTC: der Handelstag rollt um Mitternacht ET. */
export function nyYmd(d = new Date()) {
  return nyParts(d).ymd;
}

export function nextYmd(ymd) {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [year, month, day] = ymd.split("-").map(Number);
  return ymdUTC(new Date(Date.UTC(year, month - 1, day + 1)));
}

/** NYSE-Halbtag, Schluss 13:00 ET. Der 3. Juli zählt nur, wenn der 3. und der 4. Juli Werktage sind. Dazu der Freitag nach Thanksgiving und Heiligabend, sofern gehandelt wird. */
export function earlyCloseYmd(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || "")) || HOL.has(ymd)) return false;
  const [year, month, day] = ymd.split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (dow === 0 || dow === 6) return false;
  if (month === 12 && day === 24) return true;
  if (ymd === nextYmd(nthWeekday(year, 11, 4, 4))) return true;
  if (month !== 7 || day !== 3) return false;
  const july4 = new Date(Date.UTC(year, 6, 4)).getUTCDay();
  return july4 >= 1 && july4 <= 5;
}

export function isExtendedWeek(d = new Date()) {
  const { ymd, day, mins } = nyParts(d);
  if (HOL.has(ymd)) return false;
  if (day === 6) return false;
  if (day === 5 && mins >= 20 * 60) return false;
  if (day === 0 && mins < 21 * 60) return false;
  if (mins >= 20 * 60 && HOL.has(nextYmd(ymd))) return false;
  return true;
}

/** Die Tageskerze gilt erst 30 Minuten nach 16:00 ET als fertig, weil Schlussauktion und letzte Prints nachlaufen. */
export function cashSessionClosed(d = new Date()) {
  const { ymd, day, mins } = nyParts(d);
  if (HOL.has(ymd) || day === 0 || day === 6) return true;
  return mins >= 16 * 60 + 30;
}

function tradingDay(ymd) {
  const [year, month, day] = String(ymd).split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dow !== 0 && dow !== 6 && !HOL.has(ymd);
}

/** Letzte abgeschlossene NYSE-Sitzung. Vor 16:30 ET zählt der vorherige Handelstag. */
export function expectedLastNyseSession(d = new Date()) {
  let ymd = nyYmd(d);
  if (tradingDay(ymd) && cashSessionClosed(d)) return ymd;
  for (let i = 0; i < 12; i++) {
    const [year, month, day] = ymd.split("-").map(Number);
    ymd = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
    if (tradingDay(ymd)) return ymd;
  }
  return null;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const trading = isExtendedWeek();
  const { ymd, day, mins } = nyParts();
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `trading=${trading ? "true" : "false"}\nny_date=${ymd}\n`);
  }
  console.log(`NY ${ymd} weekday=${day} mins=${mins} trading_23_5=${trading}`);
}
