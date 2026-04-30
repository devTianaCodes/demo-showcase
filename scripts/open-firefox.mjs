import { loadConfig, getLaunchTabs } from "./lib/config.mjs";
import { openFirefoxWindow } from "./lib/processes.mjs";

const config = await loadConfig();
await openFirefoxWindow(getLaunchTabs(config));

console.log("Opened demo tabs in Firefox.");
