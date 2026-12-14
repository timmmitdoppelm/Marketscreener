// Eine 23/5-Session-Logik für Verify und den update-data-Workflow.
// Aktiv: So 21:00 ET – Fr 20:00 ET. Samstag ganz zu. Tägliche Pause 20:00–21:00
// bleibt „Handelswoche“ (Datenlauf darf laufen); die UI zeigt sie separat als Pause.
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const HOL = new Set([
  "2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-04-02",
  "2027-05-31", "2027-06-19", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);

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

export function isExtendedWeek(d = new Date()) {
  const { ymd, day, mins } = nyParts(d);
  if (HOL.has(ymd)) return false;
  if (day === 6) return false;
  if (day === 5 && mins >= 20 * 60) return false;
  if (day === 0 && mins < 21 * 60) return false;
  return true;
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
