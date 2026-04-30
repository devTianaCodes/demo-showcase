import { clearState, readState } from "./lib/config.mjs";
import { stopProcess } from "./lib/processes.mjs";

const state = await readState();

if (!state?.services?.length) {
  console.log("No managed services found.");
  process.exit(0);
}

for (const service of [...state.services].reverse()) {
  console.log(`STOP ${service.id}`);
  await stopProcess(service.pid);
}

await clearState();
console.log("All managed services stopped.");
