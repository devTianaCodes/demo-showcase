import process from "node:process";
import { clearState, ensureRuntimeDirs, getLaunchTabs, getLogPath, loadConfig, writeState } from "./lib/config.mjs";
import { isBuildStale, runBuild, runPreflight, waitForUrl } from "./lib/checks.mjs";
import { openFirefoxWindow, spawnDetachedService, stopProcess } from "./lib/processes.mjs";

async function stopStarted(services) {
  for (const service of [...services].reverse()) {
    await stopProcess(service.pid);
  }
  await clearState();
}

await ensureRuntimeDirs();
const config = await loadConfig();
const report = await runPreflight(config, { allowMissingBuilds: true });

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
  if (await isBuildStale(build)) {
    console.log(`RUN  ${build.label}`);
    await runBuild(build);
  }
}

const state = {
  startedAt: new Date().toISOString(),
  services: []
};

try {
  for (const service of config.services) {
    const logPath = getLogPath(service.logFile);
    console.log(`START ${service.id}`);
    const pid = spawnDetachedService(service, logPath);
    state.services.push({ id: service.id, pid, logPath });
    await writeState(state);
    await waitForUrl(service.healthUrl || service.publicUrl, service.startupTimeoutMs || 60000, service.label);
  }

  if (process.env.DEMO_SKIP_OPEN !== "1") {
    await openFirefoxWindow(getLaunchTabs(config));
  }
  console.log("Demo launcher ready.");
} catch (error) {
  console.error(error.message);
  await stopStarted(state.services);
  process.exit(1);
}
