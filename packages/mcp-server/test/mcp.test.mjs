import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SelectionHub } from "../src/hub.mjs";
import { DesktopBridge } from "../src/bridge.mjs";
import { createMcpHandler } from "../src/mcp.mjs";
import { createTools } from "../src/tools.mjs";

test("le hub WebSocket et le bridge échangent sélections et requêtes", async () => {
  const hub = new SelectionHub({ port: 0, handler: async (action, payload) => {
    if (action === "inspect.getSelection") return hub.latestSelection;
    if (action === "inspect.applyStyle") return { applied: true, ...payload };
    if (action === "inspect.enable") return { enabled: true };
    throw new Error(`action inconnue ${action}`);
  } });
  const port = await hub.start();
  const bridge = new DesktopBridge({ url: `ws://127.0.0.1:${port}`, timeoutMs: 3000 });
  await bridge.connect();

  await bridge.notifySelection({ selector: "button.pay", tag: "button" });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(bridge.latestSelection.selector, "button.pay");

  const selected = await bridge.request("inspect.getSelection", {});
  assert.equal(selected.selector, "button.pay");

  const applied = await bridge.request("inspect.applyStyle", { selector: "button.pay", property: "height", value: "40px" });
  assert.equal(applied.applied, true);
  assert.equal(applied.property, "height");

  await assert.rejects(() => bridge.request("inconnue", {}), /action inconnue/);

  bridge.close();
  await hub.close();
});

test("le serveur MCP expose et exécute les outils", async () => {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "sb-mcp-"));
  fs.mkdirSync(path.join(projectRoot, "src"), { recursive: true });
  fs.writeFileSync(path.join(projectRoot, "package.json"), JSON.stringify({ dependencies: { react: "18" } }));
  fs.writeFileSync(
    path.join(projectRoot, "src", "PayButton.tsx"),
    'export const PayButton = () => <button className="btn-pay">Confirmer le paiement</button>;',
  );

  const bridge = {
    connected: false,
    latestSelection: {
      selector: "button.btn-pay",
      tag: "button",
      className: "btn-pay",
      text: "Confirmer le paiement",
      attributes: {},
      url: "http://localhost:5173/checkout",
    },
  };
  const tools = createTools({ bridge, defaultProjectRoot: projectRoot });
  const handle = createMcpHandler({ toolRegistry: tools });

  const init = await handle({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  assert.equal(init.result.protocolVersion, "2025-03-26");
  assert.equal(init.result.serverInfo.name, "source-browser");

  const list = await handle({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const names = list.result.tools.map((tool) => tool.name);
  for (const expected of [
    "skills_select",
    "skills_load",
    "inspect_get_selection",
    "source_find",
    "git_diff",
    "tests_run",
    "capabilities_list",
    "browser_state",
    "browser_navigate",
    "browser_screenshot",
    "browser_get_dom",
    "browser_evaluate",
    "inspect_clear",
    "workspace_info",
    "history_list",
    "design_search",
    "design_get",
    "design_sources",
    "design_import",
    "design_prompt",
    "design_favorite",
    "design_collections",
    "design_history",
    "widget_list_definitions",
    "widget_list_instances",
    "widget_discover_actions",
    "widget_create_from_description",
    "widget_update_instance",
    "widget_apply_instruction",
    "widget_apply_effect",
    "widget_remove_effect",
    "widget_save_preset",
    "widget_generate_code",
    "widget_list_placements",
    "widget_preview_placement",
    "widget_commit_placement",
    "widget_undo_placement",
  ]) {
    assert.ok(names.includes(expected), expected);
  }

  const capabilities = await handle({
    jsonrpc: "2.0",
    id: 20,
    method: "tools/call",
    params: { name: "capabilities_list", arguments: {} },
  });
  assert.equal(capabilities.result.isError, false);
  assert.ok(JSON.parse(capabilities.result.content[0].text).capabilities.some((entry) => entry.tool === "browser_navigate"));

  const widgetDefinitions = await handle({
    jsonrpc: "2.0",
    id: 21,
    method: "tools/call",
    params: { name: "widget_list_definitions", arguments: { family: "actions" } },
  });
  assert.equal(widgetDefinitions.result.isError, false);
  const widgetPayload = JSON.parse(widgetDefinitions.result.content[0].text);
  assert.ok(widgetPayload.count > 0);
  assert.deepEqual(widgetPayload.validation, []);
  assert.ok(widgetPayload.definitions.every((entry) => entry.family === "actions"));

  const widgetActions = await handle({
    jsonrpc: "2.0",
    id: 22,
    method: "tools/call",
    params: { name: "widget_discover_actions", arguments: { project_root: projectRoot } },
  });
  assert.equal(widgetActions.result.isError, false);
  assert.ok(Array.isArray(JSON.parse(widgetActions.result.content[0].text).actions));

  const selected = await handle({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "skills_select",
      arguments: { task: "audit accessibilité contraste", mode: "design", framework: "react", agent: "deepseek" },
    },
  });
  assert.equal(selected.result.isError, false);
  const payload = JSON.parse(selected.result.content[0].text);
  assert.ok(payload.selected.some((entry) => entry.skill === "accessibility-audit"));

  const sourceFind = await handle({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "source_find", arguments: { project_root: projectRoot } },
  });
  assert.equal(sourceFind.result.isError, false);
  const mapping = JSON.parse(sourceFind.result.content[0].text);
  assert.equal(mapping.candidates[0].file, "src/PayButton.tsx");

  const load = await handle({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "skills_load", arguments: { id: "visual-picker-context" } },
  });
  assert.match(JSON.parse(load.result.content[0].text).content, /visual-picker-context/);

  const unknown = await handle({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "nope", arguments: {} } });
  assert.equal(unknown.result.isError, true);

  const designSearch = await handle({
    jsonrpc: "2.0",
    id: 8,
    method: "tools/call",
    params: { name: "design_search", arguments: { categories: ["maquettes"], q: "landing ia" } },
  });
  assert.equal(designSearch.result.isError, false);
  const designPayload = JSON.parse(designSearch.result.content[0].text);
  assert.ok(designPayload.items.some((item) => item.id === "maquette-ai-landing"));
  assert.ok(designPayload.connectors.some((entry) => entry.status === "connected"));
  assert.ok(designPayload.connectors.some((entry) => entry.status === "link"));

  const designSources = await handle({
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: { name: "design_sources", arguments: {} },
  });
  assert.equal(designSources.result.isError, false);
  const sourcesPayload = JSON.parse(designSources.result.content[0].text);
  assert.ok(sourcesPayload.categories.length >= 28);
  assert.equal(sourcesPayload.resourceKinds.length, 8);
  assert.ok(sourcesPayload.connectors.length >= 80);

  const designFiltered = await handle({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: { name: "design_search", arguments: { colors: ["indigo"] } },
  });
  assert.equal(designFiltered.result.isError, false);
  const filteredPayload = JSON.parse(designFiltered.result.content[0].text);
  assert.ok(filteredPayload.items.some((item) => item.id === "component-button-set"));
  assert.ok(filteredPayload.items.every((item) => item.colors.includes("indigo")));

  const designImportable = await handle({
    jsonrpc: "2.0",
    id: 12,
    method: "tools/call",
    params: { name: "design_search", arguments: { importable: true } },
  });
  assert.equal(designImportable.result.isError, false);
  const importablePayload = JSON.parse(designImportable.result.content[0].text);
  assert.equal(importablePayload.matched, 4);
  assert.ok(importablePayload.items.every((item) => item.importable && item.availableLocally));

  const designPrompt = await handle({
    jsonrpc: "2.0",
    id: 9,
    method: "tools/call",
    params: { name: "design_prompt", arguments: { resource_ids: ["maquette-ai-landing"], instruction: "Landing SaaS" } },
  });
  assert.equal(designPrompt.result.isError, false);
  assert.match(JSON.parse(designPrompt.result.content[0].text).prompt, /Landing page produit IA/);

  const git = await handle({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "git_diff", arguments: { project_root: projectRoot } } });
  assert.equal(git.result.isError, true);
});


test("les outils navigateur et sélection compactent la capture sans base64", async () => {
  const calls = [];
  const bridge = {
    connected: true,
    latestSelection: {
      selector: "button.pay",
      screenshot: "data:image/png;base64,AAAA",
      screenshotPath: "/tmp/capture.png",
      context: {
        selector: "button.pay",
        tag: "button",
        screenshot: "data:image/png;base64,AAAA",
        screenshotPath: "/tmp/capture.png",
      },
      elements: [
        {
          selector: "button.pay",
          tag: "button",
          screenshot: "data:image/png;base64,AAAA",
          screenshotPath: "/tmp/capture.png",
        },
        {
          selector: "button.cancel",
          tag: "button",
          screenshot: "data:image/png;base64,BBBB",
        },
      ],
      count: 2,
    },
    async request(action, payload = {}) {
      calls.push({ action, payload });
      if (action === "inspect.getSelection") return bridge.latestSelection;
      if (action === "browser.getState") return { connected: true, url: "http://localhost:8000/" };
      if (action === "browser.screenshot") return { ok: true, screenshotPath: "/tmp/view.png" };
      if (action === "browser.evaluate") return { ok: true, value: "Titre" };
      return { ok: true };
    },
  };
  const tools = createTools({ bridge, defaultProjectRoot: process.cwd() });

  const selection = await tools.call("inspect_get_selection");
  assert.equal(selection.context.selector, "button.pay");
  assert.equal(selection.screenshotPath, "/tmp/capture.png");
  assert.equal(selection.hasScreenshot, true);
  assert.equal(selection.screenshot, undefined);
  assert.equal(selection.context.screenshot, undefined);
  assert.equal(selection.screenshotOmitted, true);
  assert.equal(selection.count, 2);
  assert.equal(selection.elements.length, 2);
  assert.equal(selection.elements[0].selector, "button.pay");
  assert.equal(selection.elements[0].screenshot, undefined);
  assert.equal(selection.elements[0].screenshotPath, "/tmp/capture.png");
  assert.equal(selection.elements[0].hasScreenshot, true);
  assert.equal(selection.elements[1].selector, "button.cancel");
  assert.equal(selection.elements[1].screenshot, undefined);
  assert.equal(selection.elements[1].screenshotPath, null);
  assert.equal(selection.elements[1].hasScreenshot, true);

  const state = await tools.call("browser_state");
  assert.equal(state.connected, true);
  const evaluated = await tools.call("browser_evaluate", { expression: "document.title" });
  assert.equal(evaluated.value, "Titre");
  const shot = await tools.call("browser_screenshot");
  assert.equal(shot.screenshotPath, "/tmp/view.png");
  await tools.call("browser_get_dom", { selector: "body", mode: "text" });
  await tools.call("browser_click", { selector: "button.pay" });
  await tools.call("browser_type", { selector: "input[name=email]", text: "a@b.c", submit: true });
  const added = await tools.call("inspect_select", { selector: "button.cancel", additive: true });
  assert.equal(added.ok, true);
  const selectCall = calls.find((entry) => entry.action === "inspect.select");
  assert.deepEqual(selectCall.payload, { selector: "button.cancel", additive: true });

  const actions = calls.map((entry) => entry.action);
  for (const expected of ["browser.getState", "browser.evaluate", "browser.screenshot", "browser.getDom", "browser.click", "browser.type", "inspect.select"]) {
    assert.ok(actions.includes(expected), expected);
  }
  const typed = calls.find((entry) => entry.action === "browser.type");
  assert.deepEqual(typed.payload, { selector: "input[name=email]", text: "a@b.c", submit: true });
});
