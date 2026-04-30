import { spawnSync } from "node:child_process";

export function getUrlPort(url) {
  const parsed = new URL(url);
  if (parsed.port) {
    return Number(parsed.port);
  }

  return parsed.protocol === "https:" ? 443 : 80;
}

export function getServicePort(service) {
  const url = service.healthUrl || service.publicUrl;
  return url ? getUrlPort(url) : null;
}

export function getConfiguredPorts(config) {
  const ports = new Set();

  for (const service of config.services) {
    const port = getServicePort(service);
    if (port) {
      ports.add(port);
    }
  }

  return [...ports].sort((left, right) => left - right);
}

export function listPortListeners(port) {
  const result = spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-F", "pc"], {
    encoding: "utf8"
  });

  if (result.status !== 0 || !result.stdout.trim()) {
    return [];
  }

  const listeners = [];
  let current = null;

  for (const line of result.stdout.trim().split("\n")) {
    if (line.startsWith("p")) {
      current = {
        pid: Number(line.slice(1)),
        command: ""
      };
      listeners.push(current);
      continue;
    }

    if (line.startsWith("c") && current) {
      current.command = line.slice(1);
    }
  }

  return listeners.filter((listener) => Number.isFinite(listener.pid));
}

export function describePortListeners(port) {
  return listPortListeners(port)
    .map((listener) => `${listener.command || "process"} pid:${listener.pid}`)
    .join(", ");
}
