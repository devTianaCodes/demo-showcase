import process from "node:process";
import { ensureRuntimeDirs, loadConfig } from "./lib/config.mjs";
import { isBuildStale, runBuild, runPreflight } from "./lib/checks.mjs";

await ensureRuntimeDirs();
const config = await loadConfig();
const report = await runPreflight(config, {
  allowMissingBuilds: true,
  skipPorts: true,
  skipDatabase: true
});

for (const note of report.notes) {
  console.log(`OK   ${note}`);
}

if (report.errors.length) {
  for (const error of report.errors) {
    console.error(`FAIL ${error}`);
  }
  process.exit(1);
}

for (const build of config.builds || []) {
  const stale = await isBuildStale(build);
  if (!stale) {
    console.log(`SKIP ${build.label}`);
    continue;
  }

  console.log(`RUN  ${build.label}`);
  await runBuild(build);
}
