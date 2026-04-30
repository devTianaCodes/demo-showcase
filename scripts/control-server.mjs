import http from "node:http";
import { loadConfig } from "./lib/config.mjs";
import { collectStatus } from "./lib/checks.mjs";

const port = Number(process.env.CONTROL_PORT || 4180);
const config = await loadConfig();

function buildDemoLoginUrl({ loginUrl, email, password, redirect, mode = "login" }) {
  const hashParams = new URLSearchParams({
    mode,
    email,
    password,
    autologin: "1"
  });

  if (redirect) {
    hashParams.set("redirect", redirect);
  }

  return `${loginUrl}#demo=${hashParams.toString()}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const demoAccounts = [
  {
    id: "petnest-admin",
    project: "PetNest",
    label: "Admin",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://127.0.0.1:5174/auth",
      email: "admin@petnest.local",
      password: "Admin1234",
      redirect: "/admin"
    })
  },
  {
    id: "petnest-rescuer",
    project: "PetNest",
    label: "Rescuer",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://127.0.0.1:5174/auth",
      email: "rescuer@petnest.local",
      password: "Admin1234",
      redirect: "/dashboard"
    })
  },
  {
    id: "chocolate-admin",
    project: "Chocolate Craft House",
    label: "Admin",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://localhost:5175/login",
      email: "admin@chocolate.local",
      password: "Admin1234",
      redirect: "/admin/products"
    })
  },
  {
    id: "chocolate-customer",
    project: "Chocolate Craft House",
    label: "Customer",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://localhost:5175/login",
      email: "customer@chocolate.local",
      password: "Customer1234",
      redirect: "/account"
    })
  },
  {
    id: "english4u-admin",
    project: "English4U",
    label: "Admin",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://localhost:5176/login",
      email: "admin@english4u.local",
      password: "Admin123!",
      redirect: "/admin"
    })
  },
  {
    id: "english4u-student",
    project: "English4U",
    label: "Student",
    loginUrl: buildDemoLoginUrl({
      loginUrl: "http://localhost:5176/login",
      email: "student@english4u.local",
      password: "Student123!",
      redirect: "/dashboard"
    })
  }
];

function getProjects() {
  return config.services
    .filter((service) => service.openTab && service.publicUrl && ["frontend", "preview"].includes(service.type))
    .map((service) => ({
      id: service.id,
      name: service.label,
      url: service.publicUrl,
      accounts: demoAccounts.filter((account) => account.project === service.label)
    }));
}

function statusClass(project, statuses) {
  const status = statuses.find((item) => item.id === project.id);
  return status?.ready ? "ready" : "down";
}

function statusText(project, statuses) {
  const status = statuses.find((item) => item.id === project.id);
  if (status?.ready) {
    return "ready";
  }
  if (status?.pidRunning) {
    return "starting";
  }
  return "stopped";
}

function projectCard(project, statuses) {
  const accountLinks = project.accounts
    .map((account) => {
      return `<a class="button secondary" href="${escapeHtml(account.loginUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(account.label)} login</a>`;
    })
    .join("");

  return `<section class="project-card" data-project="${escapeHtml(project.id)}">
    <div class="project-head">
      <div>
        <h2>${escapeHtml(project.name)}</h2>
        <code>${escapeHtml(project.url)}</code>
      </div>
      <span class="status ${statusClass(project, statuses)}">${statusText(project, statuses)}</span>
    </div>
    <div class="actions">
      <a class="button primary" href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">Open</a>
      ${accountLinks}
    </div>
  </section>`;
}

async function pageHtml() {
  const projects = getProjects();
  const statuses = await collectStatus(config);
  const cards = projects.map((project) => projectCard(project, statuses)).join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Demo Showcase</title>
    <style>
      :root {
        color-scheme: light;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #f7f3ee;
        color: #241d19;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        background: #f7f3ee;
      }

      main {
        width: min(1180px, calc(100% - 40px));
        margin: 0 auto;
        padding: 40px 0;
      }

      header {
        display: flex;
        align-items: end;
        justify-content: space-between;
        gap: 20px;
        margin-bottom: 24px;
      }

      h1 {
        margin: 0;
        font-size: clamp(32px, 5vw, 58px);
        line-height: 1;
        letter-spacing: 0;
      }

      p {
        margin: 10px 0 0;
        max-width: 620px;
        font-size: 18px;
        line-height: 1.45;
        color: #5a4b43;
      }

      .projects {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
        gap: 16px;
      }

      .project-card {
        min-height: 178px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 24px;
        padding: 22px;
        border: 1px solid #ded6cf;
        border-radius: 8px;
        background: #fff;
        box-shadow: 0 12px 32px rgba(45, 35, 27, 0.08);
      }

      .project-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
      }

      h2 {
        margin: 0 0 8px;
        font-size: 24px;
        line-height: 1.1;
        letter-spacing: 0;
      }

      code {
        display: block;
        max-width: 100%;
        overflow-wrap: anywhere;
        font-size: 15px;
        color: #5b514c;
      }

      .status {
        flex: 0 0 auto;
        border-radius: 999px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
      }

      .ready {
        background: #dfeee0;
        color: #24562d;
      }

      .down {
        background: #f2d8d2;
        color: #783327;
      }

      .actions {
        display: flex;
        flex-wrap: nowrap;
        gap: 10px;
      }

      .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 42px;
        padding: 10px 12px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 750;
        text-decoration: none;
        white-space: nowrap;
      }

      .primary {
        background: #7d3f2e;
        color: #fff;
      }

      .secondary {
        background: #eee5dc;
        color: #332923;
      }

      .primary:hover,
      .secondary:hover {
        filter: brightness(0.97);
      }

      @media (max-width: 700px) {
        main {
          width: min(100% - 24px, 1180px);
          padding: 24px 0;
        }

        header {
          display: block;
        }

        .project-card {
          padding: 18px;
        }

        .projects {
          grid-template-columns: 1fr;
        }

        .actions {
          flex-wrap: wrap;
        }
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <div>
          <h1>Demo Showcase</h1>
          <p>Open a project, or jump straight into a demo login. Five projects, five isolated ports.</p>
        </div>
      </header>
      <section class="projects" aria-label="Projects">
        ${cards}
      </section>
    </main>
  </body>
</html>`;
}

const server = http.createServer(async (request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (request.url === "/status") {
    const statuses = await collectStatus(config);
    response.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "no-store"
    });
    response.end(JSON.stringify(statuses));
    return;
  }

  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(await pageHtml());
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Demo control listening on http://127.0.0.1:${port}`);
});
