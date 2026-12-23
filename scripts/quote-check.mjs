// ES- und NQ-Woche müssen am selben Datum enden wie der zugehörige Index.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { BASIS_LIMIT } from "./quote-returns.mjs";

export function weekAlignmentErrors(data) {
  const rows = (data && data.quotes && data.quotes.us) || [];
  const find = (symbol) => rows.find((row) => row && row.symbol === symbol);
  const errors = [];
  const weekOk = (future, index, label) => {
    if (!future || !index || future.through !== index.asOf) {
      errors.push(label + " endet nicht am Indexdatum: " + JSON.stringify({ through: future && future.through, asOf: index && index.asOf }));
    } else if (future.w1 != null && (index.w1 == null || Math.abs(future.w1 - index.w1) > BASIS_LIMIT)) {
      errors.push(label + " weicht ab: " + JSON.stringify({ future: future.w1, index: index.w1 }));
    }
  };
  weekOk(find("ES=F"), find("^GSPC"), "ES-Woche");
  weekOk(find("NQ=F"), find("^NDX"), "NQ-Woche");
  return errors;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const file = process.argv[2] || "data.json";
  const errors = weekAlignmentErrors(JSON.parse(fs.readFileSync(file, "utf8")));
  if (errors.length) {
    for (const error of errors) console.error("FAIL: " + error);
    process.exit(1);
  }
  console.log("Wochenende und Indexdatum passen zusammen.");
}
