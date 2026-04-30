import { spawn } from "node:child_process";

async function runScript(name) {
  await new Promise((resolve, reject) => {
    const child = spawn("npm", ["run", name], {
      stdio: "inherit"
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${name} exited with code ${code}`));
    });
  });
}

await runScript("force-stop");
await runScript("start");
