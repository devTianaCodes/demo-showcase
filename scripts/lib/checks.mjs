import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { getLogPath, readState } from "./config.mjs";
import { describePortListeners, getConfiguredPorts, getUrlPort, listPortListeners } from "./ports.mjs";
import { isPidRunning, isProcessGroupRunning, runForegroundCommand } from "./processes.mjs";

async function pathExists(targetPath) {
  try {
    await stat(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function newestMtime(targetPath) {
  const targetStat = await stat(targetPath);
  if (!targetStat.isDirectory()) {
    return targetStat.mtimeMs;
  }

  const entries = await readdir(targetPath, { withFileTypes: true });
  const childTimes = await Promise.all(
    entries.map((entry) => newestMtime(path.join(targetPath, entry.name)))
  );

  return Math.max(targetStat.mtimeMs, ...childTimes, 0);
}

async function listBuildSources(build) {
  const sources = [];

  for (const dirName of build.sourceDirs || []) {
    const fullPath = path.join(build.cwd, dirName);
    if (await pathExists(fullPath)) {
      sources.push(fullPath);
    }
  }

  for (const fileName of build.sourceFiles || []) {
    const fullPath = path.join(build.cwd, fileName);
    if (await pathExists(fullPath)) {
      sources.push(fullPath);
    }
  }

  return sources;
}

function findDuplicateServicePorts(config) {
  const servicePorts = new Map();

  for (const service of config.services) {
    for (const field of ["healthUrl", "publicUrl"]) {
      if (!service[field]) {
        continue;
      }

      const port = getUrlPort(service[field]);
      const entries = servicePorts.get(port) || new Map();
      const labels = entries.get(service.id) || [];
      labels.push(`${service.id}.${field}`);
      entries.set(service.id, labels);
      servicePorts.set(port, entries);
    }
  }

  return [...servicePorts.entries()]
    .filter(([, services]) => services.size > 1)
    .map(([port, services]) => ({
      port,
      labels: [...services.values()].map((labels) => labels.join("/"))
    }));
}

export async function canConnect({ host, port, timeoutMs = 800 }) {
  return await new Promise((resolve) => {
    const socket = net.createConnection({ host, port });

    const finish = (value) => {
      socket.destroy();
      resolve(value);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

export async function isHttpReady(url) {
  try {
    const response = await fetch(url, {
      redirect: "manual"
    });
    return response.status < 500;
  } catch {
    return false;
  }
}

export async function waitForUrl(url, timeoutMs, label) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await isHttpReady(url)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(`${label} did not become ready at ${url}`);
}

export async function isBuildStale(build) {
  const distPath = path.join(build.cwd, build.distDir);
  if (!(await pathExists(distPath))) {
    return true;
  }

  const sources = await listBuildSources(build);
  if (!sources.length) {
    return false;
  }

  const sourceTimes = await Promise.all(sources.map((target) => newestMtime(target)));
  const distTime = await newestMtime(distPath);
  return Math.max(...sourceTimes) > distTime;
}

export async function runBuild(build) {
  await runForegroundCommand({
    command: build.command,
    cwd: build.cwd,
    logPath: getLogPath(build.logFile),
    label: build.label
  });
}

export async function collectStatus(config) {
  const state = await readState();
  const managed = new Map((state?.services || []).map((service) => [service.id, service]));

  const statuses = [];
  for (const service of config.services) {
    const stateService = managed.get(service.id);
    const pid = stateService?.pid || null;
    const ready = service.healthUrl ? await isHttpReady(service.healthUrl) : false;
    const port = service.healthUrl || service.publicUrl ? getUrlPort(service.healthUrl || service.publicUrl) : null;
    const listeners = port ? listPortListeners(port) : [];

    statuses.push({
      id: service.id,
      label: service.label,
      showcase: service.showcase,
      type: service.type,
      pid,
      pidRunning: isPidRunning(pid) || isProcessGroupRunning(pid),
      ready,
      port,
      listeners,
      url: service.publicUrl || service.healthUrl || ""
    });
  }

  return statuses;
}

export async function runPreflight(
  config,
  { allowMissingBuilds = false, skipPorts = false, skipDatabase = false } = {}
) {
  const errors = [];
  const notes = [];
  const state = await readState();
  const liveServices = (state?.services || []).filter(
    (service) => isPidRunning(service.pid) || isProcessGroupRunning(service.pid)
  );

  if (liveServices.length) {
    errors.push(`Managed services already running: ${liveServices.map((service) => service.id).join(", ")}`);
  }

  for (const duplicate of findDuplicateServicePorts(config)) {
    errors.push(`duplicate configured port ${duplicate.port}: ${duplicate.labels.join(", ")}`);
  }

  for (const service of config.services) {
    for (const relativePath of service.installCheckPaths || []) {
      if (allowMissingBuilds && relativePath === "dist") {
        continue;
      }

      const fullPath = path.join(service.cwd, relativePath);
      if (!(await pathExists(fullPath))) {
        errors.push(`${service.id}: missing ${relativePath}`);
      }
    }

    for (const envFile of service.envFiles || []) {
      const fullPath = path.join(service.cwd, envFile);
      if (!(await pathExists(fullPath))) {
        errors.push(`${service.id}: missing ${envFile}`);
      }
    }
  }

  for (const build of config.builds || []) {
    const distPath = path.join(build.cwd, build.distDir);
    if (!allowMissingBuilds && !(await pathExists(distPath))) {
      errors.push(`${build.id}: missing ${build.distDir}; run npm run prepare`);
    }
  }

  if (!skipPorts) {
    for (const port of getConfiguredPorts(config)) {
      const usage = describePortListeners(port);
      if (usage) {
        errors.push(`port ${port} already in use: ${usage}`);
      }
    }
  }

  if (!skipDatabase) {
    for (const check of config.databaseChecks || []) {
      const ready = await canConnect({
        host: check.host,
        port: check.port,
        timeoutMs: 1200
      });

      if (!ready) {
        errors.push(`${check.label} unavailable at ${check.host}:${check.port}`);
      } else {
        notes.push(`${check.label} reachable at ${check.host}:${check.port}`);
      }
    }
  }

  return { errors, notes };
}
