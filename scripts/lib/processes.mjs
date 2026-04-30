import { closeSync, openSync } from "node:fs";
import { spawn } from "node:child_process";

function withServiceEnv(service) {
  return {
    ...process.env,
    ...service.env
  };
}

export function isPidRunning(pid) {
  if (!pid) {
    return false;
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === "EPERM") {
      return true;
    }
    return false;
  }
}

export function isProcessGroupRunning(pid) {
  if (!pid) {
    return false;
  }

  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    if (error.code === "EPERM") {
      return true;
    }
    return false;
  }
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runForegroundCommand({ command, cwd, env, logPath, label }) {
  await new Promise((resolve, reject) => {
    const output = openSync(logPath, "a");
    const child = spawn(command[0], command.slice(1), {
      cwd,
      env: { ...process.env, ...env },
      stdio: ["ignore", output, output]
    });

    child.on("error", (error) => {
      closeSync(output);
      reject(error);
    });
    child.on("exit", (code) => {
      closeSync(output);
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${label} exited with code ${code}`));
    });
  });
}

export function spawnDetachedService(service, logPath) {
  const output = openSync(logPath, "a");
  const child = spawn(service.command[0], service.command.slice(1), {
    cwd: service.cwd,
    env: withServiceEnv(service),
    stdio: ["ignore", output, output],
    detached: true
  });

  closeSync(output);
  child.unref();
  return child.pid;
}

export async function stopProcess(pid) {
  if (!pid || (!isPidRunning(pid) && !isProcessGroupRunning(pid))) {
    return;
  }

  sendSignal(pid, "SIGTERM");

  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!isPidRunning(pid) && !isProcessGroupRunning(pid)) {
      return;
    }
    await sleep(250);
  }

  sendSignal(pid, "SIGKILL");
}

function sendSignal(pid, signal) {
  try {
    if (isProcessGroupRunning(pid)) {
      process.kill(-pid, signal);
      return;
    }

    process.kill(pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") {
      throw error;
    }
  }
}

export async function openFirefoxWindow(tabs) {
  if (!tabs.length) {
    return;
  }

  await new Promise((resolve, reject) => {
    const args = [
      "-na",
      "Firefox",
      "--args",
      "--new-window",
      ...tabs
    ];

    const child = spawn("open", args, {
      stdio: "ignore"
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Firefox open failed with code ${code}`));
    });
  });
}
