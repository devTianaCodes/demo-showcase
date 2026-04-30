import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const libDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(libDir, "..", "..");
const configPath = path.join(rootDir, "config", "projects.json");
const statePath = path.join(rootDir, ".demo-pids.json");
const logsDir = path.join(rootDir, "logs");

export function getRootDir() {
  return rootDir;
}

export function getStatePath() {
  return statePath;
}

export function getLogPath(fileName) {
  return path.join(logsDir, fileName);
}

export async function ensureRuntimeDirs() {
  await mkdir(logsDir, { recursive: true });
}

export async function loadConfig() {
  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export function getManagedTabs(config) {
  return config.services
    .filter((service) => service.openTab && service.publicUrl && service.type !== "control")
    .map((service) => ({
      id: service.id,
      label: service.label,
      url: service.publicUrl,
      target: `demo-${service.id}`
    }));
}

export async function readState() {
  try {
    const raw = await readFile(statePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function writeState(state) {
  await writeFile(statePath, JSON.stringify(state, null, 2) + "\n");
}

export async function clearState() {
  await rm(statePath, { force: true });
}

export function getOpenTabs(config) {
  const tabs = config.services
    .filter((service) => service.openTab && service.publicUrl)
    .map((service) => ({
      url: service.publicUrl,
      priority: service.type === "control" ? 0 : 1
    }));

  return tabs
    .sort((left, right) => left.priority - right.priority)
    .map((entry) => entry.url);
}

export function getLaunchTabs(config) {
  const controlUrl = config.services.find((service) => service.type === "control")?.publicUrl;
  if (!controlUrl) {
    return getOpenTabs(config);
  }

  const launchTabs = getManagedTabs(config).map((tab) => {
    const launchUrl = new URL("/launch-tab", controlUrl);
    launchUrl.searchParams.set("tab", tab.id);
    return launchUrl.toString();
  });

  return [controlUrl, ...launchTabs];
}
