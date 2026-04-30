import process from "node:process";
import { ensureRuntimeDirs, loadConfig } from "./lib/config.mjs";
import { runPreflight } from "./lib/checks.mjs";

function printReport({ errors, notes }) {
  for (const note of notes) {
    console.log(`OK   ${note}`);
  }

  for (const error of errors) {
    console.error(`FAIL ${error}`);
  }
}

await ensureRuntimeDirs();
const config = await loadConfig();
const report = await runPreflight(config);

printReport(report);

if (report.errors.length) {
  process.exit(1);
}
