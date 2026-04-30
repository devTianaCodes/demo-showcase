import { loadConfig } from "./lib/config.mjs";
import { collectStatus } from "./lib/checks.mjs";

const config = await loadConfig();
const statuses = await collectStatus(config);

for (const status of statuses) {
  const blocked = !status.pidRunning && !status.ready && status.listeners.length > 0;
  const state = status.ready ? "ready" : status.pidRunning ? "starting" : blocked ? "blocked" : "stopped";
  const pid = status.pid || "-";
  const owner = blocked ? ` owner:${status.listeners.map((listener) => listener.pid).join(",")}` : "";
  console.log(`${status.showcase.padEnd(22)} ${status.label.padEnd(22)} ${state.padEnd(8)} pid:${String(pid).padEnd(8)} ${status.url}${owner}`);
}
