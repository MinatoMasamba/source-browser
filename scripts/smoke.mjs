import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const electronBinary = path.join(root, "node_modules", ".bin", "electron");
const port = Number(process.env.SMOKE_DEBUG_PORT || 9229);
const mcpPort = Number(process.env.SMOKE_MCP_PORT || 4399);
const saSmoke = process.env.SMOKE_SA_AGENT === "1";
const projectRoot = saSmoke ? fs.mkdtempSync(path.join(os.tmpdir(), "sb-sa-test-")) : process.env.SOURCE_BROWSER_PROJECT_ROOT || path.join(root, "fixtures", "demo-app");
const agentRequests = [];
let provider;
if (saSmoke) {
  fs.copyFileSync(path.join(root, "fixtures/demo-app/index.html"), path.join(projectRoot, "index.html"));
  const parseLastTool = (request) => {
    const last = [...(request.messages ?? [])].reverse().find(m => m.role === "tool");
    if (!last) return null;
    try { return JSON.parse(last.content); } catch { return null; }
  };
  const findString = (value, predicate) => {
    if (typeof value === "string") return predicate(value) ? value : null;
    if (Array.isArray(value)) { for (const item of value) { const hit = findString(item, predicate); if (hit) return hit; } return null; }
    if (value && typeof value === "object") {
      for (const item of Object.values(value)) { const hit = findString(item, predicate); if (hit) return hit; }
    }
    return null;
  };
  const ids = { widget: "", placement: "", design: "app-saas-dashboard" };
  const rememberIds = (request) => {
    const data = parseLastTool(request);
    if (!data) return;
    const widget = findString(data, v => /^(wgt|widget|inst|mdl|model)[_-]/i.test(v));
    if (widget && !ids.widget) ids.widget = widget;
    const placement = data?.placement?.id ?? findString(data, v => /^(plc|pl_|placement)[_-]/i.test(v));
    if (placement) ids.placement = placement;
    const list = data?.resources ?? data?.items ?? data?.results ?? [];
    const design = list.find?.(r => r?.id)?.id;
    if (design) ids.design = design;
  };
  const stepCall = (request, index) => {
    const call = (name, args = {}) => {
      const toolName = name === "ecrire_fichier" ? name : `mcp_source_browser_${name}`;
      return { tool_calls: [{ index: 0, id: `step-${index}`, type: "function", function: { name: toolName, arguments: JSON.stringify(args) } }] };
    };
    const responsive = "({width:window.innerWidth,height:window.innerHeight,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>window.innerWidth+1})";
    switch (index) {
      case 0: return call("inspect_get_selection");
      case 1: return call("browser_screenshot");
      case 2: return call("browser_console");
      case 3: return call("browser_set_viewport", { preset: "mobile" });
      case 4: return call("browser_evaluate", { expression: responsive });
      case 5: return call("browser_screenshot");
      case 6: return call("browser_set_viewport", { preset: "tablet" });
      case 7: return call("browser_evaluate", { expression: responsive });
      case 8: return call("browser_set_viewport", { preset: "desktop" });
      case 9: return call("browser_evaluate", { expression: responsive });
      case 10: return call("browser_evaluate", { expression: "document.title" });
      case 11: return call("browser_get_dom", { selector: "button.btn-primary", mode: "text" });
      case 12: return call("project_explore", { limit: 20 });
      case 13: return call("design_sources");
      case 14: return call("design_search", { q: "dashboard" });
      case 15: return call("design_get", { id: ids.design });
      case 16: return call("skills_load", { id: "accessibility-audit" });
      case 17: return call("widget_list_definitions", { family: "actions" });
      case 18: return call("widget_create_from_description", { text: "Bouton de paiement principal avec arrondi 12" });
      case 19: return call("widget_generate_code", { instance_id: ids.widget, target: "html" });
      case 20: return call("widget_preview_placement", { instance_id: ids.widget, position: "after" });
      case 21: return call("widget_commit_placement", { placement_id: ids.placement });
      case 22: return call("widget_undo_placement", { placement_id: ids.placement });
      case 23: return call("widget_list_instances");
      case 24: return call("widget_list_placements");
      case 25: return call("inspect_apply_style", { selector: "button.btn-primary", property: "outline", value: "2px solid #2563eb" });
      case 26: return call("browser_soft_refresh");
      case 27: return call("tests_run", { command: "node -e \"process.exit(0)\"" });
      case 28: return call("git_diff");
      case 29: return call("source_find");
      case 30: return call("skills_select", { task: "audit accessibilité contraste bouton", mode: "design", framework: "django", agent: "sa-agent" });
      case 31: return call("design_prompt", { resource_ids: [ids.design], instruction: "Reprendre la hiérarchie visuelle du tableau de bord" });
      case 32: return call("ecrire_fichier", { chemin: "theme.json", contenu: '{"accent":"navy"}' });
      default: return { content: "SA_FULL_SMOKE_OK" };
    }
  };
  provider = http.createServer(async (req, res) => {
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw);
    const index = agentRequests.length;
    agentRequests.push(request);
    rememberIds(request);
    const delta = stepCall(request, index);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.end(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: [DONE]\n\n`);
  });
  spawnSync("git", ["init", "-q"], { cwd: projectRoot });
  await new Promise(resolve => provider.listen(0, "127.0.0.1", resolve));
  const endpoint = `http://127.0.0.1:${provider.address().port}/v1/chat/completions`;
  fs.writeFileSync(path.join(projectRoot, "agent.json"), JSON.stringify({
    api_url: endpoint, api_key: "local-test", model: "fixture", max_steps: 40, permissions: { ecrire_fichier: "allow" },
  }));
  fs.writeFileSync(path.join(projectRoot, "mcp.json"), JSON.stringify({ servers: [{
    name: "source-browser", command: ["node", path.join(root, "packages/mcp-server/bin/source-mcp.mjs")],
    env: { SOURCE_BROWSER_WS_URL: `ws://127.0.0.1:${mcpPort}` },
  }] }));
}

function startFixtureServer() {
  const indexFile = path.join(projectRoot, "index.html");
  const server = http.createServer((request, response) => {
    if (request.url === "/" || request.url === "/index.html") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(fs.readFileSync(indexFile));
      return;
    }
    response.writeHead(404);
    response.end("not found");
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

const fixture = await startFixtureServer();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, { timeout = 15000, interval = 250, label = "condition" } = {}) {
  const start = Date.now();
  let lastError = null;
  while (Date.now() - start < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(interval);
  }
  throw new Error(`Timeout: ${label}${lastError ? ` (${lastError.message})` : ""}`);
}

async function targets() {
  const response = await fetch(`http://127.0.0.1:${port}/json`);
  return response.json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    let id = 1;
    const pending = new Map();
    socket.on("open", () => {
      resolve({
        async evaluate(expression) {
          const requestId = id++;
          return new Promise((res, rej) => {
            pending.set(requestId, { res, rej });
            socket.send(
              JSON.stringify({
                id: requestId,
                method: "Runtime.evaluate",
                params: { expression, awaitPromise: true, returnByValue: true },
              }),
            );
          });
        },
        close() {
          socket.close();
        },
      });
    });
    socket.on("message", (raw) => {
      const message = JSON.parse(String(raw));
      if (message.id && pending.has(message.id)) {
        const { res, rej } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) rej(new Error(message.error.message));
        else if (message.result?.exceptionDetails) {
          rej(new Error(message.result.exceptionDetails.text || "exception"));
        } else {
          res(message.result?.result?.value);
        }
      }
    });
    socket.on("error", reject);
  });
}

function startMcpClient() {
  const child = spawn("node", [path.join(root, "packages", "mcp-server", "bin", "source-mcp.mjs")], {
    cwd: root,
    env: { ...process.env, SOURCE_BROWSER_PROJECT_ROOT: projectRoot, SOURCE_BROWSER_WS_URL: `ws://127.0.0.1:${mcpPort}` },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const rl = readline.createInterface({ input: child.stdout });
  let nextId = 1;
  const pending = new Map();
  rl.on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  return {
    request(method, params) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timeout MCP ${method}`)), 8000);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        });
        child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
      });
    },
    close() {
      try {
        child.stdin.end();
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
    },
  };
}

const child = spawn(
  electronBinary,
  ["apps/desktop", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${port}`],
  {
    cwd: root,
    env: { ...process.env, SOURCE_BROWSER_PROJECT_ROOT: projectRoot, SOURCE_BROWSER_START_URL: fixture.url, SOURCE_BROWSER_MCP_PORT: String(mcpPort),
      ...(saSmoke ? { SA_AGENT_CONFIG_DIR: projectRoot, AGENT_API_URL: "", AGENT_API_KEY: "local-test", AGENT_MODEL: "fixture", SA_AGENT_GEMINI_DISCOVERY: "0", SOURCE_BROWSER_PROJECTS_ROOT: path.join(projectRoot, "projects-root") } : {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
child.stdout.on("data", (chunk) => (logs += chunk.toString()));
child.stderr.on("data", (chunk) => (logs += chunk.toString()));

let appClient = null;
let webviewClient = null;
try {
  const appTarget = await waitFor(
    async () => {
      const list = await targets();
      return list.find(
        (target) =>
          target.type === "page" &&
          (String(target.url).startsWith("file://") || String(target.url).startsWith("http://localhost:5199")),
      );
    },
    { label: "cible renderer Electron" },
  );
  appClient = await connect(appTarget.webSocketDebuggerUrl);

  await waitFor(
    async () => (await appClient.evaluate(`Boolean(window.sourceBrowser)`)) === true,
    { label: "API preload" },
  );
  await waitFor(
    async () => (await appClient.evaluate(`Boolean(document.querySelector("webview"))`)) === true,
    { label: "webview montée" },
  );
  await sleep(1500);

  const webviewTarget = await waitFor(
    async () => {
      const list = await targets();
      return list.find(
        (target) =>
          (target.type === "webview" || target.type === "page") &&
          String(target.url).startsWith(new URL(fixture.url).origin),
      );
    },
    { label: "cible webview fixture" },
  );
  webviewClient = await connect(webviewTarget.webSocketDebuggerUrl);
  await webviewClient.evaluate(`Boolean(document.querySelector("button.btn-primary"))`);

  const enabled = await appClient.evaluate(`window.sourceBrowser.inspectEnable()`);
  if (!enabled?.enabled) throw new Error("inspectEnable a échoué");

  await waitFor(
    async () => (await webviewClient.evaluate(`Boolean(window.__sourceBrowserInspector)`)) === true,
    { label: "injection inspecteur" },
  );

  await webviewClient.evaluate(`document.querySelector("button.btn-primary").click(); true`);

  const selection = await waitFor(
    async () => {
      const payload = await appClient.evaluate(`window.sourceBrowser.getSelection()`);
      return payload && payload.context?.selector ? payload : null;
    },
    { label: "sélection d'élément" },
  );

  const result = {
    selector: selection.context.selector,
    tag: selection.context.tag,
    height: selection.context.dimensions?.height,
    screenshot: Boolean(selection.context.screenshot),
    probableSource: selection.probableSource?.candidates?.[0]?.file ?? null,
    confidence: selection.probableSource?.confidence ?? null,
  };

  if (!result.selector.includes("btn-primary")) throw new Error(`Sélecteur inattendu: ${result.selector}`);
  if (!result.screenshot) throw new Error("Capture d'écran absente");
  if (result.probableSource !== "index.html") throw new Error(`Source probable inattendue: ${result.probableSource}`);

  if (saSmoke) {
    const list = await appClient.evaluate("window.sourceBrowser.agentList()");
    if (!list.agents.some(a => a.id === "sa-agent" && a.available)) throw new Error("SA_agent absent");
    const reply = await appClient.evaluate(`(async () => window.sourceBrowser.agentSend({
      agent: 'sa-agent', requestId: 'sa-smoke', mode: 'design', model: 'fixture-selected',
      context: (await window.sourceBrowser.getSelection()).context, instruction: 'Créer le thème du bouton'
    }))()`);
    const first = agentRequests[0];
    const lastReq = agentRequests.at(-1);
    const names = agentRequests.flatMap(r => (r.messages ?? []).filter(m => m.role === "assistant").flatMap(m => (m.tool_calls ?? []).map(c => c.function.name)));
    const expectedTools = ["inspect_get_selection", "browser_screenshot", "browser_console", "browser_set_viewport", "browser_evaluate", "project_explore", "source_find", "design_search", "design_get", "design_prompt", "skills_load", "skills_select", "widget_list_definitions", "widget_create_from_description", "widget_generate_code", "widget_preview_placement", "widget_commit_placement", "widget_undo_placement", "widget_list_placements", "browser_soft_refresh", "tests_run", "git_diff"];
    const missing = expectedTools.filter(name => !names.some(n => n.endsWith("_" + name) || n === name));
    if (!reply.ok || !reply.stdout.includes("SA_FULL_SMOKE_OK") || agentRequests.length !== 34 || first.model !== "fixture-selected"
      || !first.messages.some(m => m.role === "user" && m.content.includes(result.selector))
      || !first.tools.some(t => t.function.name.endsWith("inspect_get_selection"))
      || missing.length || !lastReq.messages.some(m => m.content?.includes("internal:json {file} : ok"))
      || !reply.stdout.includes("- Outil ")
      || !first.messages.some(m => m.content?.includes("Compétences sélectionnées"))
      || !reply.stdout.includes("mcp_source_browser_widget_preview_placement")
      || !/"ok"\s*:\s*true/.test((lastReq.messages ?? []).filter(m => m.role === "tool").map(m => String(m.content ?? "")).join("\n"))
      || fs.readFileSync(path.join(projectRoot, "index.html"), "utf8").includes('data-widget-instance')
      || !/"insertedCount"\s*:\s*1/.test((lastReq.messages ?? []).filter(m => m.role === "tool").map(m => String(m.content ?? "")).join("\n"))
      || !/"width"\s*:\s*390/.test((lastReq.messages ?? []).filter(m => m.role === "tool").map(m => String(m.content ?? "")).join("\n"))
      || JSON.parse(fs.readFileSync(path.join(projectRoot, "theme.json"))).accent !== "navy") {
      const toolCorpus = (lastReq.messages ?? []).filter(m => m.role === "tool").map(m => String(m.content ?? "")).join("\n");
      const checks = {
        final: reply.stdout.includes("SA_FULL_SMOKE_OK"),
        model: first.model,
        events: reply.stdout.includes("- Outil "),
        skillsAuto: first.messages.some(m => m.content?.includes("Compétences sélectionnées")),
        previewEvent: reply.stdout.includes("mcp_source_browser_widget_preview_placement"),
        fastCheck: lastReq.messages.some(m => m.content?.includes("internal:json {file} : ok")),
        theme: fs.existsSync(path.join(projectRoot, "theme.json")) ? JSON.parse(fs.readFileSync(path.join(projectRoot, "theme.json"))).accent : null,
        responsive: /"width"\s*:\s*390/.test(toolCorpus) && /"overflow"\s*:\s*false/.test(toolCorpus),
        commit: /"insertedCount"\s*:\s*1/.test(toolCorpus) && /"committedAt"/.test(toolCorpus),
        undo: fs.existsSync(path.join(projectRoot, "index.html")) && !fs.readFileSync(path.join(projectRoot, "index.html"), "utf8").includes('data-widget-instance'),
        tests: /"ok"\s*:\s*true/.test(toolCorpus),
      };
      throw new Error(`Parcours SA_agent incomplet : ${agentRequests.length} requêtes, outils manquants=${missing.join(",")}, code ${reply.code}, checks=${JSON.stringify(checks)}, tail=${reply.stdout.slice(-600)}`);
    }
    const sessions = await appClient.evaluate("window.sourceBrowser.agentSessions()");
    const session = sessions.sessions.find((entry) => entry.lastInstruction.includes("Créer le thème du bouton"));
    if (!session || session.messageCount !== 1 || session.lastStatus !== "done") throw new Error("Session de conversation non listée après exécution");
    const selected = await appClient.evaluate(`window.sourceBrowser.agentSessionSelect(${session.id})`);
    if (!selected.messages.some((message) => message.instruction.includes("Créer le thème du bouton") && message.status === "done")) {
      throw new Error("Messages de session non restitués");
    }
    const widgetDirs = fs.existsSync(path.join(projectRoot, "widgets")) ? fs.readdirSync(path.join(projectRoot, "widgets")) : [];
    if (!widgetDirs.length) throw new Error("Dossier de widget non créé");
    const widgetDir = path.join(projectRoot, "widgets", widgetDirs[0]);
    if (!fs.existsSync(path.join(widgetDir, "widget.html")) || !fs.existsSync(path.join(widgetDir, "widget.css")) || !fs.existsSync(path.join(widgetDir, "widget.js")) || !fs.existsSync(path.join(widgetDir, "widget.json"))) {
      throw new Error("Architecture de widget incomplète");
    }
    const createdProject = await appClient.evaluate(`window.sourceBrowser.createProject({ name: "smoke-projet", template: "react-tailwind" })`);
    if (!createdProject.created || !createdProject.sessionId
      || !fs.existsSync(path.join(createdProject.projectRoot, "package.json"))
      || !fs.existsSync(path.join(createdProject.projectRoot, "src", "App.jsx"))
      || !fs.existsSync(path.join(createdProject.projectRoot, "src", "components"))) {
      throw new Error("Nouveau projet ou architecture non créé");
    }
    const freshSession = await appClient.evaluate(`window.sourceBrowser.agentSessionNew({ title: "Onglet smoke", tabId: "tab-smoke" })`);
    if (!freshSession.sessionId || freshSession.projectRoot !== createdProject.projectRoot) {
      throw new Error("Session dédiée au nouvel onglet non créée");
    }
    const selectedFresh = await appClient.evaluate(`window.sourceBrowser.agentSessionSelect(${freshSession.sessionId})`);
    if (!Array.isArray(selectedFresh.messages)) throw new Error("Sélection de session vide impossible");
    await appClient.evaluate(`window.sourceBrowser.switchProject({ projectRoot: ${JSON.stringify(projectRoot)} })`);
    await appClient.evaluate(`window.sourceBrowser.agentSessionSelect(${session.id})`);
    console.log("SA_agent : sessions, projet dédié, architecture clone/widget et outils MCP validés (API locale simulée)");
  }

  await appClient.evaluate(
    `window.sourceBrowser.applyStyle({ selector: ${JSON.stringify(result.selector)}, property: "height", value: "40px" })`,
  );
  const computedHeight = await webviewClient.evaluate(
    `getComputedStyle(document.querySelector(${JSON.stringify(result.selector)})).height`,
  );
  if (computedHeight !== "40px") throw new Error(`Style non appliqué: ${computedHeight}`);

  const skillSelection = await appClient.evaluate(
    `window.sourceBrowser.skillsSelect({ task: "audit accessibilité contraste du bouton", mode: "design", framework: "django", agent: "opencode" })`,
  );
  if (!skillSelection?.selected?.some((entry) => entry.skill === "accessibility-audit")) {
    throw new Error("Sélection de compétence inattendue");
  }

  const mcp = startMcpClient();
  try {
    await mcp.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "smoke", version: "1.0.0" },
    });
    const mcpTools = await mcp.request("tools/list", {});
    const toolNames = mcpTools.tools.map((tool) => tool.name);
    if (!toolNames.includes("inspect_get_selection") || !toolNames.includes("skills_select")) {
      throw new Error("Outils MCP manquants");
    }
    const mcpSelection = await mcp.request("tools/call", { name: "inspect_get_selection", arguments: {} });
    const parsed = JSON.parse(mcpSelection.content[0].text);
    if (parsed.context?.selector !== selection.context.selector) {
      throw new Error("La sélection MCP ne correspond pas à la sélection du navigateur");
    }
    if (parsed.screenshot || parsed.context?.screenshot) {
      throw new Error("La capture base64 ne doit pas être renvoyée dans le texte MCP");
    }
    if (!parsed.screenshotPath || !parsed.hasScreenshot) {
      throw new Error("Chemin de capture absent du contexte MCP");
    }

    async function callMcpTool(name, args = {}) {
      const response = await mcp.request("tools/call", { name, arguments: args });
      const payload = JSON.parse(response.content[0].text);
      if (response.isError) throw new Error(`${name}: ${payload.error || "échec"}`);
      return payload;
    }

    const state = await callMcpTool("browser_state");
    if (!state.connected || !String(state.url || "").startsWith(fixture.url)) {
      throw new Error(`État navigateur inattendu: ${state.url}`);
    }
    const evaluated = await callMcpTool("browser_evaluate", { expression: "document.title" });
    if (!evaluated.ok || evaluated.value !== "Mboka Demo — Paiement QR") {
      throw new Error(`Évaluation navigateur inattendue: ${JSON.stringify(evaluated)}`);
    }
    const dom = await callMcpTool("browser_get_dom", { selector: "button.btn-primary", mode: "text", maxLength: 500 });
    if (!dom.ok || !String(dom.content).includes("Payer maintenant")) {
      throw new Error("Extraction DOM MCP inattendue");
    }
    const viewportShot = await callMcpTool("browser_screenshot");
    if (!viewportShot.ok || !viewportShot.screenshotPath || !fs.existsSync(viewportShot.screenshotPath)) {
      throw new Error("Capture viewport MCP absente");
    }
    const workspace = await callMcpTool("workspace_info");
    if (path.resolve(workspace.projectRoot) !== path.resolve(projectRoot)) {
      throw new Error(`Projet MCP inattendu: ${workspace.projectRoot}`);
    }
    const history = await callMcpTool("history_list");
    if (!Array.isArray(history.selections) || history.selections.length === 0) {
      throw new Error("Historique MCP vide");
    }

    const mcpSkills = await mcp.request("tools/call", {
      name: "skills_select",
      arguments: { task: "teste le parcours de paiement", mode: "test", framework: "django", agent: "claude-code" },
    });
    const parsedSkills = JSON.parse(mcpSkills.content[0].text);
    if (!parsedSkills.selected.some((entry) => entry.skill === "natural-testing")) {
      throw new Error("Sélection de compétences MCP inattendue");
    }

    await callMcpTool("inspect_select", { selector: "button.btn-secondary", additive: true });
    const multiSelection = await waitFor(
      async () => {
        try {
          const current = await callMcpTool("inspect_get_selection");
          return current.count === 2 ? current : null;
        } catch {
          return null;
        }
      },
      { label: "multi-sélection MCP" },
    );
    const multiSelectors = (multiSelection.elements ?? []).map((entry) => entry.selector);
    if (!multiSelectors.some((selector) => selector.includes("btn-primary")) || !multiSelectors.some((selector) => selector.includes("btn-secondary"))) {
      throw new Error(`Multi-sélection MCP inattendue: ${JSON.stringify(multiSelectors)}`);
    }
    if ((multiSelection.elements ?? []).some((entry) => entry.screenshot)) {
      throw new Error("Une capture base64 figure dans les éléments MCP");
    }
    await callMcpTool("inspect_clear");
    await waitFor(
      async () => (await appClient.evaluate(`window.sourceBrowser.getSelection()`)) === null,
      { label: "effacement de la sélection" },
    );
    console.log(
      JSON.stringify(
        {
          ok: true,
          selection: result,
          computedHeight,
          skills: skillSelection.selected.map((entry) => entry.skill),
          mcp: {
            tools: toolNames.length,
            selectionSelector: parsed.context.selector,
            screenshotPath: parsed.screenshotPath,
            viewportScreenshot: viewportShot.screenshotPath,
            browserUrl: state.url,
            skills: parsedSkills.selected.map((e) => e.skill),
            multiSelection: multiSelectors,
          },
        },
        null,
        2,
      ),
    );
  } finally {
    mcp.close();
  }
} catch (error) {
  console.error("SMOKE FAILED:", error.message);
  console.error(logs.slice(-3000));
  process.exitCode = 1;
} finally {
  webviewClient?.close();
  appClient?.close();
  child.kill("SIGTERM");
  await sleep(300);
  if (!child.killed) child.kill("SIGKILL");
  fixture.server.close();
  provider?.close();
  if (saSmoke) fs.rmSync(projectRoot, { recursive: true, force: true });
}
