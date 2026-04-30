import { clearState, loadConfig, readState } from "./lib/config.mjs";
import { getConfiguredPorts, listPortListeners } from "./lib/ports.mjs";
import { stopProcess } from "./lib/processes.mjs";

async function stopPid(pid, label) {
  try {
    await stopProcess(pid);
    console.log(`STOP ${label}`);
  } catch (error) {
    console.error(`FAIL ${label}: ${error.message}`);
    return false;
  }

  return true;
}

const config = await loadConfig();
const state = await readState();
const stoppedPids = new Set();
let ok = true;

for (const service of [...(state?.services || [])].reverse()) {
  stoppedPids.add(service.pid);
  ok = (await stopPid(service.pid, service.id)) && ok;
}

for (const port of getConfiguredPorts(config)) {
  for (const listener of listPortListeners(port)) {
    if (stoppedPids.has(listener.pid)) {
      continue;
    }

    stoppedPids.add(listener.pid);
    ok = (await stopPid(listener.pid, `${listener.command || "process"} pid:${listener.pid} on port ${port}`)) && ok;
  }
}

await clearState();

if (!ok) {
  process.exit(1);
}

console.log("All configured demo services stopped.");
