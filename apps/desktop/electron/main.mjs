import { app, BrowserWindow, dialog, ipcMain, shell, webContents } from "electron";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { projectHTML, sessionPreview } from "./session-preview.mjs";
import { SelectionHub } from "../../../packages/mcp-server/src/hub.mjs";
import { parseInspectorEvent } from "../../../packages/dom-inspector/src/index.mjs";
import { buildEnableScript, buildDisableScript, buildSelectScript, buildApplyStyleScript, buildSoftRefreshScript } from "../../../packages/dom-inspector/src/index.mjs";
import { mapElementToSources, detectFramework, listProjectFiles } from "../../../packages/source-mapper/src/index.mjs";
import { createStore } from "../../../packages/storage/src/index.mjs";
import { createDesignLibrary, importLocalDesignResource } from "../../../packages/design-library/src/index.mjs";
import { createWidgetFactory, discoverProjectActions, buildPreviewScript, buildRemovePreviewScript, buildVerifyInsertedScript } from "../../../packages/widget-factory/src/index.mjs";
import { buildManifest, createSelectQuery, selectSkills } from "../../../packages/skills/src/index.mjs";
import { buildAgentPrompt, DEFAULT_AGENT_COMMANDS } from "../../../packages/core/src/index.mjs";
import { augmentProcessPath, findExecutable, parseSaAgentModelsOutput, resolveSaAgentBinary } from "./agent-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");

let mainWindow = null;
let store = null;
let hub = null;
let settings = { projectRoot: "", agentCommands: {}, agentModels: {} };
const modelsCache = new Map();
let currentSessionId = null;
let activeWebContentsId = null;
const attached = new Map();
const activeProcesses = new Map();
const consoleBuffer = [];
let projectWatcher = null;
let pendingPreviewOpen = false;
let appReady = false;
const designLibrary = createDesignLibrary();
let widgetFactory = null;

function designCatalogPayload(query = {}) {
  const favoriteIds = store?.listDesignFavorites() ?? [];
  const collectionId = query.collectionId ?? query.collection_id ?? null;
  const collectionIds = collectionId !== null && collectionId !== undefined && collectionId !== ""
    ? store?.listDesignCollectionItems(collectionId) ?? []
    : undefined;
  const result = designLibrary.search({
    ...query,
    favoriteIds,
    collectionIds,
    favoritesOnly: Boolean(query.favoritesOnly ?? query.favorites_only),
  });
  return {
    ...result,
    favoriteIds,
    collections: store?.listDesignCollections() ?? [],
    history: store?.listDesignHistory(20) ?? [],
    imports: store?.listDesignImports(20) ?? [],
    validated: designLibrary.validate().length === 0,
  };
}

function designGetPayload(resourceId, { record = false } = {}) {
  const id = String(resourceId ?? "").trim();
  if (!id) throw new Error("Identifiant de ressource requis");
  const favoriteIds = store?.listDesignFavorites() ?? [];
  const detail = designLibrary.get(id, { favoriteIds });
  if (!detail) throw new Error(`Ressource Design Library introuvable: ${id}`);
  const entry = record && store ? store.addDesignHistory({ resourceId: id, action: "view" }) : null;
  return { ...detail, favoriteIds, historyEntry: entry };
}

function designSourcesPayload() {
  return {
    version: designLibrary.version,
    categories: designLibrary.categories,
    connectors: designLibrary.connectors,
    facets: designLibrary.facets,
    resourceKinds: designLibrary.resourceKinds,
    validate: designLibrary.validate(),
  };
}

function designImportPayload(resourceId) {
  const id = String(resourceId ?? "").trim();
  if (!id) throw new Error("Identifiant de ressource requis");
  const detail = designLibrary.get(id);
  if (!detail) throw new Error(`Ressource Design Library introuvable: ${id}`);
  if (!store) throw new Error("Stockage local indisponible");
  const imported = importLocalDesignResource({
    resource: detail.resource,
    repoRoot: REPO_ROOT,
    destRoot: path.join(app.getPath("userData"), "design-library", "imports"),
  });
  const entry = store.addDesignImport(imported);
  store.addDesignHistory({
    resourceId: id,
    action: "import",
    metadata: { importId: entry.id, fingerprint: entry.fingerprint, localPath: entry.localPath },
  });
  return { imported: entry, imports: store.listDesignImports(20), history: store.listDesignHistory(20) };
}

augmentProcessPath();

function settingsFile() {
  return path.join(app.getPath("userData"), "settings.json");
}

function loadSettings() {
  try {
    const parsed = JSON.parse(fs.readFileSync(settingsFile(), "utf8"));
    settings = { ...settings, ...parsed };
  } catch {
    // default settings
  }
  const envProjectRoot = process.env.SOURCE_BROWSER_PROJECT_ROOT;
  if (envProjectRoot && fs.existsSync(envProjectRoot)) {
    settings.projectRoot = path.resolve(envProjectRoot);
  } else if (!settings.projectRoot || !fs.existsSync(settings.projectRoot)) {
    settings.projectRoot = process.cwd();
  }
  if (path.resolve(settings.projectRoot) === path.join(REPO_ROOT, "apps", "desktop")) {
    settings.projectRoot = REPO_ROOT;
  }
}

function projectsRoot() {
  const configured = String(settings.projectsRoot || process.env.SOURCE_BROWSER_PROJECTS_ROOT || "").trim();
  const base = configured || path.join(app.getPath("documents"), "SourceBrowserProjects");
  fs.mkdirSync(base, { recursive: true });
  return path.resolve(base);
}

function slugifyProjectName(name) {
  const slug = String(name ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug) throw new Error("Nom de projet invalide");
  return slug.slice(0, 64);
}

function projectTemplateFiles(name, template) {
  const htmlCss = {
    "index.html": `<!DOCTYPE html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${name}</title>\n  <link rel="stylesheet" href="assets/css/style.css">\n</head>\n<body>\n  <main class="app-shell">\n    <h1>${name}</h1>\n    <p>Projet créé dans Source Browser.</p>\n  </main>\n  <script src="assets/js/app.js"></script>\n</body>\n</html>\n`,
    "assets/css/style.css": `:root { color-scheme: light; font-family: system-ui, sans-serif; }\n* { box-sizing: border-box; }\nbody { margin: 0; background: #f8fafc; color: #0f172a; }\n.app-shell { max-width: 1120px; margin: 0 auto; padding: 32px 20px; }\n`,
    "assets/js/app.js": `document.documentElement.dataset.project = ${JSON.stringify(name)};\n`,
    "README.md": `# ${name}\n\nProjet créé avec Source Browser (${template}).\n`,
    "AGENTS.md": `# ${name}\n\n## Check\n\n\`\`\`sh\nauto\n\`\`\`\n`,
  };
  if (template === "react-tailwind") {
    return {
      "package.json": JSON.stringify({ name: slugifyProjectName(name), private: true, version: "0.1.0", type: "module", scripts: { dev: "vite", build: "vite build", preview: "vite preview" }, dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" }, devDependencies: { "@vitejs/plugin-react": "^4.3.4", "@tailwindcss/vite": "^4.0.0", tailwindcss: "^4.0.0", vite: "^6.0.0" } }, null, 2) + "\n",
      "vite.config.js": `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nimport tailwindcss from "@tailwindcss/vite";\nexport default defineConfig({ plugins: [react(), tailwindcss()] });\n`,
      "index.html": `<!DOCTYPE html>\n<html lang="fr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>\n`,
      "src/main.jsx": `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./styles.css";\ncreateRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);\n`,
      "src/App.jsx": `export default function App() {\n  return <main className="mx-auto max-w-5xl p-8"><h1 className="text-2xl font-semibold">${name}</h1><p className="mt-2 text-slate-600">Projet React + Tailwind créé dans Source Browser.</p></main>;\n}\n`,
      "src/styles.css": `@import "tailwindcss";\n`,
      "src/components/.gitkeep": "",
      "public/.gitkeep": "",
      "README.md": `# ${name}\n\nProjet React + Tailwind créé avec Source Browser.\n`,
      "AGENTS.md": `# ${name}\n\n## Check\n\n\`\`\`sh\nauto\n\`\`\`\n`,
    };
  }
  if (template === "vue") {
    return {
      "package.json": JSON.stringify({ name: slugifyProjectName(name), private: true, version: "0.1.0", type: "module", scripts: { dev: "vite", build: "vite build", preview: "vite preview" }, dependencies: { vue: "^3.5.0" }, devDependencies: { "@vitejs/plugin-vue": "^5.2.0", vite: "^6.0.0" } }, null, 2) + "\n",
      "vite.config.js": `import { defineConfig } from "vite";\nimport vue from "@vitejs/plugin-vue";\nexport default defineConfig({ plugins: [vue()] });\n`,
      "index.html": `<!DOCTYPE html>\n<html lang="fr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title></head>\n<body><div id="app"></div><script type="module" src="/src/main.js"></script></body>\n</html>\n`,
      "src/main.js": `import { createApp } from "vue";\nimport App from "./App.vue";\nimport "./style.css";\ncreateApp(App).mount("#app");\n`,
      "src/App.vue": `<template><main class="shell"><h1>${name}</h1><p>Projet Vue créé dans Source Browser.</p></main></template>\n<style scoped>.shell { max-width: 960px; margin: 0 auto; padding: 32px; }</style>\n`,
      "src/style.css": `body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }\n`,
      "src/components/.gitkeep": "",
      "public/.gitkeep": "",
      "README.md": `# ${name}\n\nProjet Vue créé avec Source Browser.\n`,
      "AGENTS.md": `# ${name}\n\n## Check\n\n\`\`\`sh\nauto\n\`\`\`\n`,
    };
  }
  if (template === "svelte") {
    return {
      "package.json": JSON.stringify({ name: slugifyProjectName(name), private: true, version: "0.1.0", type: "module", scripts: { dev: "vite", build: "vite build", preview: "vite preview" }, devDependencies: { "@sveltejs/vite-plugin-svelte": "^5.0.0", svelte: "^5.0.0", vite: "^6.0.0" } }, null, 2) + "\n",
      "vite.config.js": `import { defineConfig } from "vite";\nimport { svelte } from "@sveltejs/vite-plugin-svelte";\nexport default defineConfig({ plugins: [svelte()] });\n`,
      "index.html": `<!DOCTYPE html>\n<html lang="fr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title></head>\n<body><div id="app"></div><script type="module" src="/src/main.js"></script></body>\n</html>\n`,
      "src/main.js": `import { mount } from "svelte";\nimport App from "./App.svelte";\nimport "./app.css";\nmount(App, { target: document.getElementById("app") });\n`,
      "src/App.svelte": `<script>let title = ${JSON.stringify(name)};</script>\n<main class="shell"><h1>{title}</h1><p>Projet Svelte créé dans Source Browser.</p></main>\n`,
      "src/app.css": `body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; } .shell { max-width: 960px; margin: 0 auto; padding: 32px; }\n`,
      "src/components/.gitkeep": "",
      "README.md": `# ${name}\n\nProjet Svelte créé avec Source Browser.\n`,
      "AGENTS.md": `# ${name}\n\n## Check\n\n\`\`\`sh\nauto\n\`\`\`\n`,
    };
  }
  if (template === "flutter") {
    return {
      "pubspec.yaml": `name: ${slugifyProjectName(name).replace(/-/g, "_")}\ndescription: Projet créé dans Source Browser.\npublish_to: none\nversion: 0.1.0+1\nenvironment:\n  sdk: ">=3.3.0 <4.0.0"\ndependencies:\n  flutter:\n    sdk: flutter\nflutter:\n  uses-material-design: true\n`,
      "lib/main.dart": `import 'package:flutter/material.dart';\n\nvoid main() => runApp(const DemoApp());\n\nclass DemoApp extends StatelessWidget {\n  const DemoApp({super.key});\n  @override\n  Widget build(BuildContext context) => MaterialApp(title: ${JSON.stringify(name)}, home: const Scaffold(center: Text('${name.replace(/'/g, "\\'")}')));\n}\n`,
      "test/widget_test.dart": `import 'package:flutter_test/flutter_test.dart';\nimport 'package:flutter/material.dart';\nimport 'package:${slugifyProjectName(name).replace(/-/g, "_")}/main.dart';\n\nvoid main() { testWidgets('rend le titre', (tester) async { await tester.pumpWidget(const DemoApp()); expect(find.byType(MaterialApp), findsOneWidget); }); }\n`,
      "assets/.gitkeep": "",
      "README.md": `# ${name}\n\nProjet Flutter créé avec Source Browser.\n`,
      "AGENTS.md": `# ${name}\n\n## Check\n\n\`\`\`sh\nauto\n\`\`\`\n`,
    };
  }
  return htmlCss;
}

function scaffoldProject({ name, template = "html-css", parentDir = null } = {}) {
  const cleanName = String(name ?? "").trim();
  if (!cleanName) throw new Error("Nom de projet requis");
  const slug = slugifyProjectName(cleanName);
  const parent = path.resolve(parentDir || projectsRoot());
  fs.mkdirSync(parent, { recursive: true });
  const root = path.join(parent, slug);
  if (fs.existsSync(root)) throw new Error(`Le dossier existe déjà : ${root}`);
  const files = projectTemplateFiles(cleanName, template);
  for (const [relative, content] of Object.entries(files)) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  if (template === "html-css") {
    fs.mkdirSync(path.join(root, "assets", "img"), { recursive: true });
    fs.mkdirSync(path.join(root, "assets", "fonts"), { recursive: true });
    fs.writeFileSync(path.join(root, "assets", "img", ".gitkeep"), "");
    fs.writeFileSync(path.join(root, "assets", "fonts", ".gitkeep"), "");
  }
  const entryFile = path.join(root, "index.html");
  return {
    root,
    slug,
    name: cleanName,
    template,
    entryUrl: fs.existsSync(entryFile) ? `file://${entryFile}` : `file://${root}`,
  };
}

function projectInfoPayload(root = settings.projectRoot) {
  const files = listProjectFiles(root, { maxFiles: 800 }).map((file) => path.relative(root, file).split(path.sep).join("/"));
  const framework = detectFramework(root);
  return {
    projectRoot: root,
    framework,
    defaultTestCommand: framework === "flutter" ? "flutter test" : framework === "django" ? "python manage.py test" : "npm test",
    files,
  };
}

function activateProjectRoot(root) {
  pendingPreviewOpen = false;
  settings.projectRoot = path.resolve(root);
  saveSettings();
  startProjectWatcher(settings.projectRoot);
  widgetFactory?.setProjectRoot(settings.projectRoot);
  return projectInfoPayload(settings.projectRoot);
}

function materializeWidgetWorkspace(instance) {
  if (!instance?.id || !widgetFactory || !settings.projectRoot || !fs.existsSync(settings.projectRoot)) return null;
  try {
    const safeName = slugifyProjectName(instance.name || instance.widgetType || "widget");
    const folder = path.join(settings.projectRoot, "widgets", `${safeName}-${String(instance.id).slice(-8)}`);
    fs.mkdirSync(folder, { recursive: true });
    const generated = widgetFactory.generateInstance(instance.id, "html");
    const written = [];
    for (const file of generated.files ?? []) {
      const filename = path.basename(String(file.name || "index.html"));
      fs.writeFileSync(path.join(folder, filename), String(file.content ?? ""));
      written.push(filename);
    }
    fs.writeFileSync(path.join(folder, "widget.json"), JSON.stringify({
      id: instance.id, name: instance.name, widgetType: instance.widgetType, modelId: instance.modelId,
      target: generated.target ?? "html", files: written, createdAt: new Date().toISOString(),
    }, null, 2) + "\n");
    return path.relative(settings.projectRoot, folder).split(path.sep).join("/");
  } catch (error) {
    console.warn("Dossier widget non créé:", error.message);
    return null;
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (error) {
    console.warn("Impossible de sauvegarder les réglages:", error.message);
  }
}

function skillsDirFor(projectRoot) {
  const projectSkills = projectRoot ? path.join(projectRoot, ".agents", "skills") : null;
  if (projectSkills && fs.existsSync(projectSkills)) return projectSkills;
  return path.join(REPO_ROOT, ".agents", "skills");
}

function getManifest(projectRoot = settings.projectRoot) {
  return buildManifest(skillsDirFor(projectRoot), { repoRoot: REPO_ROOT });
}

function getActiveWebContents() {
  const id = activeWebContentsId ?? [...attached.keys()].at(-1);
  if (!id) return null;
  const entry = attached.get(id);
  if (!entry || entry.wc.isDestroyed()) return null;
  return entry.wc;
}

async function executeInActive(script) {
  const wc = getActiveWebContents();
  if (!wc) throw new Error("Aucun onglet de navigateur attaché");
  return wc.executeJavaScript(script, true);
}

async function softRefreshActive() {
  const wc = getActiveWebContents();
  if (!wc) return { ok: false, error: "no-webview" };
  const currentUrl = typeof wc.getURL === "function" ? wc.getURL() : "";
  // Ne jamais injecter le script de fetch dans une page d'erreur Chromium
  // (chrome-error://) ou une URL non HTTP : cela génère une erreur console.
  if (!/^https?:\/\//i.test(currentUrl)) return { ok: false, error: "page-non-rafraichissable" };
  try {
    return await wc.executeJavaScript(buildSoftRefreshScript(), true);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function moveActiveHistory(action) {
  const wc = getActiveWebContents();
  if (!wc) throw new Error("Aucun onglet de navigateur attaché");
  const history = wc.navigationHistory;
  if (action === "back") {
    if (history?.canGoBack?.()) history.goBack();
    else if (wc.canGoBack?.()) wc.goBack();
    else return { ok: false, reason: "no-previous-page" };
  } else if (history?.canGoForward?.()) history.goForward();
  else if (wc.canGoForward?.()) wc.goForward();
  else return { ok: false, reason: "no-next-page" };
  return { ok: true };
}

function activeBrowserState() {
  const wc = getActiveWebContents();
  const windowState = mainWindow && !mainWindow.isDestroyed()
    ? {
        bounds: mainWindow.getBounds(),
        maximized: mainWindow.isMaximized(),
        fullScreen: mainWindow.isFullScreen(),
      }
    : null;
  if (!wc) {
    return { connected: false, attached: attached.size, window: windowState, error: "Aucun onglet de navigateur attaché" };
  }
  const history = wc.navigationHistory;
  return {
    connected: true,
    attached: attached.size,
    webContentsId: wc.id,
    url: wc.getURL(),
    title: wc.getTitle(),
    loading: wc.isLoading(),
    canGoBack: history?.canGoBack ? history.canGoBack() : Boolean(wc.canGoBack?.()),
    canGoForward: history?.canGoForward ? history.canGoForward() : Boolean(wc.canGoForward?.()),
    window: windowState,
  };
}

function normalizeTargetUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) throw new Error("URL requise");
  let target = value;
  if (!/^[a-z][\w+.-]*:/i.test(target)) {
    target = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(target) ? `http://${target}` : `https://${target}`;
  }
  if (!/^(https?|file|about):/i.test(target)) {
    throw new Error("Schéma d'URL non autorisé (http, https, file ou about)");
  }
  return target;
}

async function navigateActive(rawUrl) {
  const wc = getActiveWebContents();
  if (!wc) throw new Error("Aucun onglet de navigateur attaché");
  const url = normalizeTargetUrl(rawUrl);
  const load = wc.loadURL(url).then(() => ({ loaded: true })).catch((error) => ({ loadError: error instanceof Error ? error.message : String(error) }));
  const outcome = await Promise.race([
    load,
    new Promise((resolve) => setTimeout(() => resolve({ pending: true }), 1200)),
  ]);
  return { ok: !outcome?.loadError, url, ...outcome, state: activeBrowserState() };
}

function isJavaScriptExpression(source) {
  try {
    // Vérification syntaxique uniquement : aucune exécution.
    new Function(`return (async () => (${source}))();`);
    return true;
  } catch {
    return false;
  }
}

async function evaluateInActive(expression) {
  const source = String(expression ?? "").trim();
  if (!source) throw new Error("Expression JavaScript requise");
  const trimmed = source.replace(/;+\s*$/, "");
  const body = isJavaScriptExpression(source) ? `return (${trimmed});` : source;
  const script = `(async () => {
    try {
      const value = await (async () => { ${body} })();
      let safe = null;
      if (value !== undefined) {
        try { safe = JSON.parse(JSON.stringify(value)); }
        catch { safe = String(value); }
      }
      return { ok: true, value: safe };
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) };
    }
  })()`;
  return executeInActive(script);
}

async function getActiveDom({ selector = "body", mode = "html", maxLength = 20000 } = {}) {
  const chosen = String(selector || "body");
  const htmlMode = String(mode || "html").toLowerCase() !== "text";
  const limit = Math.max(100, Math.min(Number(maxLength) || 20000, 100000));
  const script = `(() => {
    try {
      const selector = ${JSON.stringify(chosen)};
      const el = document.querySelector(selector) || (selector === ":root" ? document.documentElement : null);
      if (!el) return { ok: false, error: "Élément introuvable: " + selector };
      const content = ${htmlMode ? "el.outerHTML" : "(el.innerText || el.textContent || '')"};
      const text = String(content || '');
      return {
        ok: true,
        selector,
        mode: ${JSON.stringify(htmlMode ? "html" : "text")},
        length: text.length,
        content: text.slice(0, ${limit}),
        truncated: text.length > ${limit},
        url: location.href,
        title: document.title,
      };
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) };
    }
  })()`;
  return executeInActive(script);
}

async function clickActive({ selector, index = 0 } = {}) {
  const chosen = String(selector ?? "").trim();
  if (!chosen) throw new Error("Sélecteur CSS requis");
  const idx = Math.max(0, Math.floor(Number(index) || 0));
  const script = `(() => {
    try {
      const elements = document.querySelectorAll(${JSON.stringify(chosen)});
      const el = elements[${idx}];
      if (!el) return { ok: false, error: "Élément introuvable", count: elements.length };
      el.scrollIntoView({ block: "center", inline: "center" });
      const rect = el.getBoundingClientRect();
      el.click();
      return {
        ok: true,
        tag: el.tagName ? el.tagName.toLowerCase() : null,
        text: String(el.innerText || el.textContent || "").trim().slice(0, 200),
        count: elements.length,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      };
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) };
    }
  })()`;
  return executeInActive(script);
}

async function typeActive({ selector, text = "", submit = false } = {}) {
  const chosen = String(selector ?? "").trim();
  if (!chosen) throw new Error("Sélecteur CSS requis");
  const value = String(text ?? "");
  const script = `(() => {
    try {
      const el = document.querySelector(${JSON.stringify(chosen)});
      if (!el) return { ok: false, error: "Élément introuvable" };
      el.scrollIntoView({ block: "center", inline: "center" });
      el.focus();
      const text = ${JSON.stringify(value)};
      if (el.isContentEditable) {
        el.textContent = text;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
      } else {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(el, text);
        else el.value = text;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (${submit ? "true" : "false"}) {
        if (el.form && typeof el.form.requestSubmit === "function") el.form.requestSubmit();
        else el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
      }
      return { ok: true, tag: el.tagName ? el.tagName.toLowerCase() : null, value: text.slice(0, 1000) };
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) };
    }
  })()`;
  return executeInActive(script);
}

const BROWSER_VIEWPORT_PRESETS = Object.freeze({
  desktop: { width: 1440, height: 900, mobile: false },
  tablet: { width: 768, height: 1024, mobile: false },
  mobile: { width: 390, height: 844, mobile: true },
  mobileSmall: { width: 360, height: 740, mobile: true },
});

async function setActiveViewport({ preset, width, height } = {}) {
  const wc = getActiveWebContents();
  if (!wc) return { ok: false, error: "no-webview" };
  const chosen = BROWSER_VIEWPORT_PRESETS[preset] ?? {};
  const w = Math.max(240, Math.min(Number(width ?? chosen.width ?? 1440) || 1440, 3840));
  const h = Math.max(240, Math.min(Number(height ?? chosen.height ?? 900) || 900, 2160));
  const mobile = chosen.mobile ?? w < 600;
  try {
    if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
    await wc.debugger.sendCommand("Emulation.setDeviceMetricsOverride", {
      width: w, height: h, deviceScaleFactor: 1, mobile,
    });
    return { ok: true, preset: preset ?? null, width: w, height: h, mobile };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function projectScreenshotDir() {
  const root = settings.projectRoot ? path.resolve(settings.projectRoot) : "";
  if (root && fs.existsSync(root)) {
    const localDir = path.join(root, ".agent-cache", "screenshots");
    try {
      fs.mkdirSync(localDir, { recursive: true });
      return localDir;
    } catch {
      // repli vers le dossier de l'application si le projet n'est pas inscriptible
    }
  }
  const fallback = path.join(app.getPath("userData"), "screenshots");
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

async function captureActiveViewportScreenshot() {
  const wc = getActiveWebContents();
  if (!wc) throw new Error("Aucun onglet de navigateur attaché");
  const image = await wc.capturePage();
  const size = image.getSize();
  const dir = projectScreenshotDir();
  const file = path.join(dir, `viewport-${Date.now()}.png`);
  const png = image.toPNG();
  fs.writeFileSync(file, png);
  return {
    ok: true,
    screenshotPath: file,
    width: size.width,
    height: size.height,
    bytes: png.length,
    url: wc.getURL(),
    title: wc.getTitle(),
  };
}

const LIVE_EXTENSIONS = new Set([
  ".html", ".htm", ".css", ".scss", ".sass", ".less", ".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte",
  ".py", ".json", ".svg",
]);

function snapshotProjectSources(root) {
  const snapshot = new Map();
  if (!root || !fs.existsSync(root)) return snapshot;
  let files = [];
  try {
    files = listProjectFiles(root, { maxFiles: 2000 });
  } catch {
    return snapshot;
  }
  for (const file of files) {
    if (!LIVE_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
    const rel = path.relative(root, file).split(path.sep).join("/");
    if (rel.startsWith("widgets/") || rel.startsWith("node_modules/") || rel.startsWith(".agent-cache/")) continue;
    try {
      const stat = fs.statSync(file);
      snapshot.set(file, `${stat.mtimeMs}:${stat.size}`);
    } catch {
      // fichier supprimé pendant le scan
    }
  }
  return snapshot;
}

function stopProjectWatcher() {
  if (!projectWatcher) return;
  clearInterval(projectWatcher.interval);
  if (projectWatcher.timer) clearTimeout(projectWatcher.timer);
  projectWatcher = null;
}

function probeLocalHttpUrl(rawUrl, timeoutMs = 450) {
  return new Promise((resolve) => {
    let target;
    try {
      target = new URL(rawUrl);
    } catch {
      resolve(false);
      return;
    }
    if (target.protocol !== "http:") {
      resolve(false);
      return;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    const req = http.request(
      {
        hostname: target.hostname,
        port: target.port || 80,
        path: `${target.pathname || "/"}${target.search || ""}`,
        method: "GET",
        timeout: timeoutMs,
      },
      (res) => {
        res.resume();
        finish(res.statusCode >= 200 && res.statusCode < 400);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      finish(false);
    });
    req.on("error", () => finish(false));
    req.end();
  });
}

function isLocalHttpUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "0.0.0.0"].includes(u.hostname);
  } catch {
    return false;
  }
}

function findPreviewHtmlFile(root, changedFiles = []) {
  if (!root) return "";
  const withinRoot = (candidate) => {
    const rel = path.relative(root, candidate);
    return rel && !rel.startsWith("..") && !path.isAbsolute(rel);
  };
  for (const rel of changedFiles) {
    if (!/\.(html?|htm)$/i.test(rel)) continue;
    const candidate = path.resolve(root, rel);
    if (withinRoot(candidate) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  for (const rel of ["index.html", "index.htm", "dashboard.html", "public/index.html", "dist/index.html", "build/index.html"]) {
    const candidate = path.join(root, rel);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return "";
}

function detectDevServerCandidates(root) {
  const candidates = [];
  const add = (url) => {
    if (!url) return;
    try {
      const normalized = new URL(url).href;
      if (!candidates.includes(normalized)) candidates.push(normalized);
    } catch {
      // URL invalide ignorée
    }
  };
  const rootUrl = process.env.SOURCE_BROWSER_START_URL;
  if (rootUrl && /^https?:\/\//i.test(rootUrl)) add(rootUrl);
  const wc = getActiveWebContents();
  const currentUrl = wc && !wc.isDestroyed() ? wc.getURL() : "";
  if (isLocalHttpUrl(currentUrl)) add(currentUrl);
  let pkg = null;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  } catch {
    // projet sans package.json
  }
  const scripts = pkg?.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
  const scriptText = Object.values(scripts).filter((value) => typeof value === "string").join(" ");
  const ports = [];
  for (const match of scriptText.matchAll(/(?:--port(?:=|\s+)|PORT=)(\d{2,5})/g)) {
    const port = Number(match[1]);
    if (Number.isInteger(port) && port >= 1024 && port <= 65535 && !ports.includes(port)) ports.push(port);
  }
  if (/vite\b/i.test(scriptText) && !ports.includes(5173)) ports.push(5173);
  if (/next\s+dev/i.test(scriptText) && !ports.includes(3000)) ports.push(3000);
  if (/ng\s+serve/i.test(scriptText) && !ports.includes(4200)) ports.push(4200);
  if (ports.length === 0 && scripts.dev) {
    if (/webpack|react-scripts/i.test(String(scripts.dev)) && !ports.includes(3000)) ports.push(3000);
    if (/nuxi|nuxt/i.test(String(scripts.dev)) && !ports.includes(3000)) ports.push(3000);
  }
  const framework = (() => {
    try {
      return detectFramework(root);
    } catch {
      return "";
    }
  })();
  if (framework === "django" && !ports.includes(8000)) ports.push(8000);
  if (framework === "flask" && !ports.includes(5000)) ports.push(5000);
  if (!rootUrl && !isLocalHttpUrl(currentUrl)) {
    for (const port of [8000, 5173, 3000, 4200, 5000]) {
      if (!ports.includes(port)) ports.push(port);
    }
  }
  for (const port of ports) {
    add(`http://127.0.0.1:${port}/`);
  }
  return candidates;
}

async function resolvePreviewTarget(changedFiles = []) {
  const root = settings.projectRoot;
  const saved = store?.getSession(currentSessionId);
  const previous = saved?.project_root === root ? sessionPreview(saved) : "";
  const changedPage = changedFiles.find(file => /\.html?$/i.test(file));
  if (changedPage && detectFramework(root) === "static") return projectHTML(root, changedPage);
  if (previous && !changedPage) return previous;
  // A listening port alone does not identify a project. Only reuse the page
  // explicitly open in this workspace; never scan other development servers.
  const current = getActiveWebContents()?.getURL();
  const candidates = isLocalHttpUrl(current) ? [current] : [];
  const probes = await Promise.all(candidates.map((url) => probeLocalHttpUrl(url)));
  const reachable = candidates.filter((_, index) => probes[index]);
  const changedHtml = changedFiles.find((rel) => /\.(html?|htm)$/i.test(rel));
  if (changedHtml) {
    const htmlFile = findPreviewHtmlFile(root, [changedHtml]);
    if (htmlFile) {
      if (reachable.length) {
        try {
          const base = new URL(reachable[0]);
          const rel = path.relative(root, htmlFile).split(path.sep).join("/");
          return new URL(rel, `${base.origin}/`).href;
        } catch {
          // repli fichier local
        }
      }
      return pathToFileURL(htmlFile).href;
    }
  }
  if (reachable.length) return reachable[0];
  if (current?.startsWith('file:')) return sessionPreview({ project_root: root, url: current });
  return "";
}

async function syncPreviewForWork({ changedFiles = [], reason = "agent" } = {}) {
  const owner = currentSessionId;
  const root = settings.projectRoot;
  const wc = getActiveWebContents();
  if (!wc) {
    pendingPreviewOpen = true;
    return { ok: false, error: "no-webview", reason, awaitingWebview: true };
  }
  pendingPreviewOpen = false;
  const target = await resolvePreviewTarget(changedFiles);
  if (owner !== currentSessionId || root !== settings.projectRoot || wc !== getActiveWebContents()) return { ok: false, reason: 'stale' };
  const current = wc.getURL();
  let navigated = false;
  let refreshed = false;
  let reloaded = false;
  let error = null;
  if (target && (!current || current === "about:blank" || current !== target)) {
    try {
      const outcome = await navigateActive(target);
      navigated = Boolean(outcome?.ok);
      if (!navigated) error = outcome?.loadError ?? "navigation impossible";
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }
  if (!navigated) {
    const currentUrl = !wc.isDestroyed() ? wc.getURL() : "";
    const canSoftRefresh = /^https?:\/\//i.test(currentUrl);
    const canReload = /^(https?|file):\/\//i.test(currentUrl);
    if (!canReload) {
      error = target ? "aperçu indisponible" : "aucune page d'aperçu chargée";
    } else if (canSoftRefresh) {
      try {
        const result = await softRefreshActive();
        if (result?.ok) {
          refreshed = true;
        } else if (changedFiles.length || target) {
          reloaded = await reloadActiveAndWait();
          if (!reloaded) error = result?.error ?? error;
        }
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
        if (changedFiles.length || target) reloaded = await reloadActiveAndWait();
      }
    } else if (changedFiles.length || target) {
      reloaded = await reloadActiveAndWait();
    }
  }
  return {
    ok: navigated || refreshed || reloaded,
    navigated,
    refreshed,
    reloaded,
    target,
    url: !wc.isDestroyed() ? wc.getURL() : target,
    error,
    reason,
  };
}

async function emitPreviewSync(changedFiles = [], reason = "agent", extra = {}) {
  const result = await syncPreviewForWork({ changedFiles, reason });
  emitToRenderer("preview:patched", {
    files: changedFiles,
    changes: result.refreshed ? Math.max(1, extra.changes ?? 0) : result.reloaded ? 1 : 0,
    live: reason !== "agent-start",
    reason,
    ...result,
    ...extra,
  });
  return result;
}

function startProjectWatcher(root) {
  stopProjectWatcher();
  if (!root || !fs.existsSync(root)) return;
  let snapshot = snapshotProjectSources(root);
  const state = { root, interval: null, timer: null, pending: new Set() };
  const flush = async () => {
    if (state !== projectWatcher) return;
    state.timer = null;
    const files = [...state.pending];
    state.pending.clear();
    if (!files.length) return;
    if (getActiveWebContents()?.getURL() === 'about:blank' && !activeProcesses.size) return;
    const result = await emitPreviewSync(files, "live", { ts: Date.now() });
    if (state !== projectWatcher) return;
    if (!result.ok && getActiveWebContents() && files.length) {
      emitToRenderer("preview:patched", {
        files,
        ok: Boolean(result?.ok),
        changes: result?.changes ?? 0,
        error: result?.error ?? null,
        ts: Date.now(),
        live: true,
      });
    }
  };
  state.interval = setInterval(() => {
    const next = snapshotProjectSources(root);
    const changed = [];
    for (const [file, signature] of next) {
      if (snapshot.get(file) !== signature) changed.push(file);
    }
    for (const file of snapshot.keys()) {
      if (!next.has(file)) changed.push(file);
    }
    if (!changed.length) return;
    snapshot = next;
    for (const file of changed) {
      state.pending.add(path.relative(root, file).split(path.sep).join("/"));
    }
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      flush().catch(() => undefined);
    }, 450);
  }, 800);
  projectWatcher = state;
}

function compactProbableSource(mapping, { maxCandidates = 5, maxExcerpt = 900 } = {}) {
  if (!mapping || typeof mapping !== "object") return mapping;
  return {
    ...mapping,
    candidates: Array.isArray(mapping.candidates)
      ? mapping.candidates.slice(0, maxCandidates).map((candidate) => ({
          ...candidate,
          excerpt: typeof candidate.excerpt === "string" && candidate.excerpt.length > maxExcerpt
            ? `${candidate.excerpt.slice(0, maxExcerpt)}…`
            : candidate.excerpt,
          reasons: Array.isArray(candidate.reasons) ? candidate.reasons.slice(0, 8) : candidate.reasons,
        }))
      : mapping.candidates,
  };
}

function sanitizeContextForStorage(context) {
  if (!context) return null;
  const copy = { ...context };
  delete copy.screenshot;
  if (copy.probableSource) {
    copy.probableSource = {
      ...copy.probableSource,
      candidates: copy.probableSource.candidates?.map((candidate) => ({ ...candidate, excerpt: undefined })),
    };
  }
  return copy;
}

async function captureScreenshot(wc, context) {
  try {
    const dims = context?.dimensions;
    const viewport = context?.viewport ?? {};
    if (!dims) return null;
    const x = Math.max(0, Math.floor(dims.x));
    const y = Math.max(0, Math.floor(dims.y));
    const width = Math.max(1, Math.min(Math.floor(dims.width), (viewport.width ?? 100000) - x));
    const height = Math.max(1, Math.min(Math.floor(dims.height), (viewport.height ?? 100000) - y));
    if (width <= 0 || height <= 0) return null;
    const image = await wc.capturePage({ x, y, width, height });
    const dataUrl = image.toDataURL();
    let screenshotPath = null;
    try {
      const dir = projectScreenshotDir();
      const file = path.join(dir, `selection-${Date.now()}.png`);
      fs.writeFileSync(file, image.toPNG());
      screenshotPath = file;
    } catch {
      // storage of screenshot is best-effort
    }
    return { dataUrl, screenshotPath };
  } catch {
    return null;
  }
}

function emitToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

async function handleInspectorSelection(wc, event) {
  const rawElements = Array.isArray(event.elements) && event.elements.length
    ? event.elements.filter(Boolean)
    : event.context
      ? [event.context]
      : [];
  const primaryRaw = event.primary ?? event.context ?? rawElements[0] ?? null;
  if (!primaryRaw) {
    hub.latestSelection = null;
    hub.broadcast({ type: "event", event: "selection", payload: null });
    emitToRenderer("selection:update", null);
    return;
  }
  const projectRoot = settings.projectRoot;
  const probableSource = compactProbableSource(mapElementToSources(primaryRaw, projectRoot));
  const screenshot = await captureScreenshot(wc, primaryRaw);
  const primary = {
    ...primaryRaw,
    screenshot: screenshot?.dataUrl ?? null,
    screenshotPath: screenshot?.screenshotPath ?? null,
    probableSource,
  };
  let primaryAssigned = false;
  const elements = rawElements.map((element) => {
    const isPrimary = !primaryAssigned && (element === primaryRaw || (element.selector && element.selector === primaryRaw.selector));
    if (isPrimary) {
      primaryAssigned = true;
      return primary;
    }
    return { ...element, probableSource: compactProbableSource(mapElementToSources(element, projectRoot)) };
  });
  if (!primaryAssigned) elements.unshift(primary);
  const payload = {
    context: primary,
    elements,
    count: elements.length,
    probableSource,
    screenshot: screenshot?.dataUrl ?? null,
    screenshotPath: screenshot?.screenshotPath ?? null,
    timestamp: Date.now(),
  };
  hub.latestSelection = payload;
  if (store && currentSessionId) {
    try {
      store.addSelection({
        sessionId: currentSessionId,
        context: sanitizeContextForStorage(primary),
        screenshotPath: screenshot?.screenshotPath ?? null,
      });
    } catch (error) {
      console.warn("Historique sélection:", error.message);
    }
  }
  hub.broadcast({ type: "event", event: "selection", payload });
  emitToRenderer("selection:update", payload);
}

function attachWebview(webContentsId) {
  if (attached.has(webContentsId)) return { ok: true, already: true };
  const wc = webContents.fromId(webContentsId);
  if (!wc) return { ok: false, error: "webContents introuvable" };
  const onConsole = (event, level, message) => {
    const text = typeof event?.message === "string" ? event.message : typeof message === "string" ? message : "";
    const parsed = parseInspectorEvent(text);
    if (parsed) {
      if (parsed.type === "selection") {
        handleInspectorSelection(wc, parsed).catch((error) => console.warn(error));
      } else if (parsed.type === "mode") {
        emitToRenderer("inspect:mode", parsed);
      }
      return;
    }
    const entry = {
      level: typeof event?.level === "string" ? event.level : level,
      message: text,
      lineNumber: event?.lineNumber ?? null,
      sourceId: event?.sourceId ?? null,
      timestamp: Date.now(),
    };
    consoleBuffer.push(entry);
    if (consoleBuffer.length > 300) consoleBuffer.splice(0, consoleBuffer.length - 300);
    emitToRenderer("console:message", entry);
  };
  wc.on("console-message", onConsole);
  wc.once("destroyed", () => attached.delete(webContentsId));
  attached.set(webContentsId, { wc, onConsole });
  activeWebContentsId = webContentsId;
  if (pendingPreviewOpen) {
    pendingPreviewOpen = false;
    setTimeout(() => {
      emitPreviewSync([], "agent-attach").catch(() => undefined);
    }, 150);
  }
  return { ok: true };
}

function runShellStreaming({ command, cwd, env, channel, requestId, timeoutMs = 300000, processKey = null, onStdoutChunk = null, onStderrChunk = null }) {
  return new Promise((resolve) => {
    const useProcessGroup = Boolean(processKey);
    const child = spawn("sh", ["-lc", command], {
      cwd,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      detached: useProcessGroup,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let canceled = false;
    let settled = false;
    let exitFallback = null;
    let timer = null;
    let entry = null;
    const killProcess = (signal) => {
      if (useProcessGroup && child.pid) {
        try {
          process.kill(-child.pid, signal);
          return;
        } catch {
          // fall back to killing the shell only
        }
      }
      try {
        child.kill(signal);
      } catch {
        // process already exited
      }
    };
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (exitFallback) clearTimeout(exitFallback);
      if (entry && activeProcesses.get(processKey) === entry) activeProcesses.delete(processKey);
    };
    const finalize = (code, errorMessage = null) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (errorMessage) stderr = `${stderr}${errorMessage}`;
      resolve({
        ok: code === 0 && !timedOut && !canceled,
        code: code ?? -1,
        stdout,
        stderr,
        timedOut,
        canceled,
      });
    };
    entry = processKey
      ? {
          child,
          cancel: () => {
            if (settled) return;
            canceled = true;
            killProcess("SIGTERM");
            setTimeout(() => {
              if (settled) return;
              killProcess("SIGKILL");
              setTimeout(() => {
                if (!settled) finalize(-1);
              }, 400).unref?.();
            }, 1500).unref?.();
          },
        }
      : null;
    if (entry) activeProcesses.set(processKey, entry);
    timer = setTimeout(() => {
      timedOut = true;
      killProcess("SIGTERM");
      setTimeout(() => {
        if (!settled) killProcess("SIGKILL");
      }, 1500).unref?.();
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (onStdoutChunk) onStdoutChunk(text);
      else emitToRenderer(channel, { requestId, stream: "stdout", text });
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (onStderrChunk) onStderrChunk(text);
      else emitToRenderer(channel, { requestId, stream: "stderr", text });
    });
    child.on("error", (error) => finalize(-1, error.message));
    child.on("exit", (code) => {
      exitFallback = setTimeout(() => {
        // Le processus principal est terminé : on libère d'éventuels descendants qui gardent stdout ouvert.
        if (useProcessGroup && !settled) killProcess("SIGKILL");
        finalize(code ?? -1);
      }, 400);
      exitFallback.unref?.();
    });
    child.on("close", (code) => finalize(code ?? -1));
  });
}

const DEFAULT_AGENT_TIMEOUT_MS = 30 * 60 * 1000;

function agentTimeoutMs(agent) {
  const raw = settings.agentTimeouts?.[agent] ?? settings.agentTimeoutMs ?? process.env.SOURCE_BROWSER_AGENT_TIMEOUT_MS;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed >= 30000) return Math.min(parsed, 4 * 60 * 60 * 1000);
  return DEFAULT_AGENT_TIMEOUT_MS;
}

function agentCommands() {
  return { ...DEFAULT_AGENT_COMMANDS, ...(settings.agentCommands ?? {}) };
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function saAgentExtraDirs() {
  const dirs = [
    process.env.SA_AGENT_DIR,
    path.resolve(REPO_ROOT, "..", "mboka-solution", "sa-agent"),
    path.resolve(REPO_ROOT, "..", "sa-agent"),
    settings.projectRoot ? path.join(settings.projectRoot, "sa-agent") : "",
    settings.projectRoot ? path.join(settings.projectRoot, "bin") : "",
  ];
  return dirs.filter(Boolean);
}

function saAgentBinary() {
  return resolveSaAgentBinary({ env: process.env, home: os.homedir(), extraDirs: saAgentExtraDirs() });
}

function saAgentConfigDir() {
  const explicit = String(process.env.SA_AGENT_CONFIG_DIR ?? "").trim();
  if (explicit && fs.existsSync(path.join(explicit, "agent.json"))) return explicit;
  if (settings.projectRoot && (
    fs.existsSync(path.join(settings.projectRoot, "agent.json")) ||
    fs.existsSync(path.join(settings.projectRoot, "secrets.enc"))
  )) return "";
  for (const dir of saAgentExtraDirs()) {
    if (fs.existsSync(path.join(dir, "agent.json"))) return dir;
  }
  return "";
}

function resolveCommandBinary(command, agent) {
  if (agent !== "sa-agent" || !/^sa-agent\b/.test(command)) return command;
  const binary = saAgentBinary();
  if (!binary) throw new Error("SA_agent introuvable : définissez SA_AGENT_BIN ou installez le binaire sa-agent dans le PATH.");
  return command.replace(/^sa-agent\b/, shellQuote(binary));
}

function applyModelToCommand(command, agent, model) {
  if (!model) return command;
  const quoted = shellQuote(model);
  if (agent === "sa-agent" && /^sa-agent\b/.test(command)) {
    return command.replace(/^sa-agent\b/, `sa-agent -model ${quoted}`);
  }
  if (agent === "opencode" && /^opencode\s+run\b/.test(command)) {
    return command.replace(/^opencode\s+run\b/, `opencode run --model ${quoted}`);
  }
  if (agent === "claude-code" && /^claude\b/.test(command)) {
    return command.replace(/^claude\b/, `claude --model ${quoted}`);
  }
  if (agent === "codex" && /^codex\s+exec\b/.test(command)) {
    return command.replace(/^codex\s+exec\b/, `codex exec -m ${quoted}`);
  }
  if (agent === "gemini" && /^gemini\b/.test(command)) {
    return command.replace(/^gemini\b/, `gemini --model ${quoted}`);
  }
  return command;
}

function ensureOpencodeJsonCommand(command, agent) {
  if (agent !== "opencode") return command;
  if (!/^opencode\s+run\b/.test(command)) return command;
  if (/--format(?:=|\s+)/.test(command)) return command;
  return command.replace(/^opencode\s+run\b/, "opencode run --format json");
}

function applyScreenshotToCommand(command, agent, screenshotPath) {
  if (!screenshotPath || !fs.existsSync(screenshotPath)) return command;
  const quoted = shellQuote(screenshotPath);
  if (agent === "opencode" && /^opencode\s+run\b/.test(command) && !/--file(?:=|\s+)/.test(command)) {
    return command.replace(/^opencode\s+run\b/, `opencode run --file ${quoted}`);
  }
  if (agent === "codex" && /^codex\s+exec\b/.test(command) && !/-i(?:=|\s+)/.test(command)) {
    return command.replace(/^codex\s+exec\b/, `codex exec -i ${quoted}`);
  }
  return command;
}

function clampText(value, max = 1600) {
  const text = typeof value === "string" ? value : (() => {
    try {
      return JSON.stringify(value ?? "", null, 2);
    } catch {
      return String(value ?? "");
    }
  })();
  return text.length > max ? `${text.slice(0, max)}\n… (tronqué)` : text;
}

function describeToolCall(tool, input = {}, state = {}) {
  const parts = [];
  if (input && typeof input === "object") {
    if (input.filePath) parts.push(`fichier: ${input.filePath}`);
    else if (input.path) parts.push(`chemin: ${input.path}`);
    if (input.command) parts.push(`commande: ${input.command}`);
    if (input.pattern) parts.push(`recherche: ${input.pattern}${input.path ? ` dans ${input.path}` : ""}`);
    if (input.query) parts.push(`requête: ${input.query}`);
    if (input.url) parts.push(`url: ${input.url}`);
    if (input.description) parts.push(`description: ${input.description}`);
    if (!parts.length && Object.keys(input).length) parts.push(clampText(input, 500));
  }
  if (!parts.length && state.title) parts.push(String(state.title));
  return parts.join(" · ");
}

function createAgentTraceSession({ requestId, command, jsonMode = false }) {
  let buffer = "";
  let sequence = 0;
  let transcript = "";
  const events = [];
  const emitEvent = (event) => {
    events.push(event);
    emitToRenderer("agent:trace", { requestId, event });
  };
  const addTrace = (kind, title, detail = "", status = "info", extra = {}) => {
    const event = {
      id: `${requestId}-trace-${++sequence}`,
      requestId,
      kind,
      title,
      detail,
      status,
      timestamp: Date.now(),
      ...extra,
    };
    emitEvent(event);
    return event;
  };
  const appendOutput = (text) => {
    if (!text) return;
    transcript += text;
    emitToRenderer("agent:output", { requestId, stream: "stdout", text });
  };
  const handleTool = (part = {}) => {
    const tool = String(part.tool ?? "outil");
    const state = part.state ?? {};
    const input = state.input && typeof state.input === "object" ? state.input : {};
    const rawStatus = String(state.status ?? "running");
    const status = rawStatus === "error" || rawStatus === "failed" ? "error" : rawStatus === "completed" || rawStatus === "done" ? "done" : "running";
    const detail = describeToolCall(tool, input, state);
    if (/todo|task/i.test(tool)) {
      const rawTodos = Array.isArray(input.todos) ? input.todos : Array.isArray(input.items) ? input.items : Array.isArray(state.todos) ? state.todos : [];
      const items = rawTodos.map((todo) => ({
        content: String(todo?.content ?? todo?.title ?? todo?.text ?? todo ?? ""),
        status: todo?.status ? String(todo.status) : "pending",
      }));
      addTrace("task", "Plan de tâches", detail, status, { items, tool });
      appendOutput(`- Plan de tâches (${items.length} étape${items.length > 1 ? "s" : ""})\n`);
      return;
    }
    const output = state.output ?? state.metadata?.output ?? "";
    addTrace("tool", tool, detail, status, {
      tool,
      input,
      output: output ? clampText(output, 1600) : "",
    });
    appendOutput(`- Outil ${tool} [${status}]${detail ? ` : ${detail}` : ""}\n`);
  };
  const handleLine = (line) => {
    if (!line.trim()) return;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      appendOutput(`${line}\n`);
      return;
    }
    if (!event || typeof event !== "object") return;
    const part = event.part && typeof event.part === "object" ? event.part : {};
    const type = String(event.type ?? part.type ?? "");
    const hint = `${type} ${part.type ?? ""} ${event.properties?.type ?? ""}`.toLowerCase();
    if (/permission|approval|confirm|question/.test(hint) && type !== "tool_use") {
      const detail = clampText(event.properties ?? part ?? event, 900);
      addTrace("permission", "Demande d'approbation", detail, "pending");
      appendOutput(`- Demande d'approbation : ${detail.split("\n")[0]}\n`);
      return;
    }
    if (type === "tool_use" || part.type === "tool") {
      handleTool(part);
      return;
    }
    if (type === "tool_start" || type === "tool_finish") {
      const tool = String(event.tool ?? "outil");
      const detail = [event.target ? `cible: ${event.target}` : "", event.command ? `commande: ${event.command}` : ""].filter(Boolean).join(" · ");
      if (type === "tool_start") {
        addTrace("tool", tool, detail, "running", { tool });
        appendOutput(`- Outil ${tool} [running]${detail ? ` : ${detail}` : ""}\n`);
      } else {
        const raw = String(event.status ?? "ok");
        const status = raw === "ok" || raw === "unchanged" ? "done" : raw === "refused" ? "pending" : "error";
        const suffix = event.duration_ms ? ` · ${event.duration_ms} ms` : "";
        addTrace("tool", tool, `terminé${suffix}`, status, { tool, output: event.detail ? clampText(event.detail, 1200) : "" });
        appendOutput(`- Outil ${tool} [${status}]${suffix}\n`);
      }
      return;
    }
    if (type === "step_start" || part.type === "step-start" || type === "step_finish" || part.type === "step-finish") {
      return;
    }
    if (type === "text" || part.type === "text") {
      const text = String(part.text ?? event.text ?? "");
      if (!text) return;
      appendOutput(`${text}${text.endsWith("\n") ? "" : "\n"}`);
      addTrace("assistant", "Réponse de l'agent", "", "done", { text: clampText(text, 12000) });
      return;
    }
    if (/reasoning|thinking/i.test(type) || /reasoning|thinking/i.test(String(part.type ?? ""))) {
      const text = String(part.text ?? part.content ?? "");
      if (text) addTrace("reasoning", "Réflexion", "", "done", { text: clampText(text, 4000) });
      return;
    }
    if (type === "error" || event.error) {
      const detail = clampText(event.error ?? event.message ?? event, 1200);
      addTrace("error", "Erreur de l'agent", detail, "error");
      appendOutput(`- Erreur : ${detail.split("\n")[0]}\n`);
      return;
    }
  };
  const finish = () => {
    if (!jsonMode && buffer) {
      appendOutput(buffer);
      buffer = "";
    } else if (buffer.trim()) {
      handleLine(buffer);
      buffer = "";
    }
  };
  return {
    start() {
      addTrace("status", "Démarrage de l'agent", command, "running");
    },
    onStdoutChunk(text) {
      if (!jsonMode) {
        appendOutput(text);
        return;
      }
      buffer += text;
      let index = buffer.indexOf("\n");
      while (index !== -1) {
        const line = buffer.slice(0, index).replace(/\r$/, "");
        buffer = buffer.slice(index + 1);
        handleLine(line);
        index = buffer.indexOf("\n");
      }
    },
    addTrace,
    finish,
    getTranscript() {
      return transcript;
    },
    getEvents() {
      return events;
    },
  };
}

function minimalModelDetails(models) {
  const details = {};
  for (const raw of models) {
    const id = String(raw ?? "").trim();
    if (!id) continue;
    const parts = id.split("/");
    details[id] = {
      id,
      provider: parts.length > 1 ? parts[0] : "",
      model: id,
      available: true,
      status: "disponible",
    };
  }
  return details;
}

function parseSaAgentModelsJSON(raw) {
  const payload = JSON.parse(String(raw ?? ""));
  const details = {};
  const models = [];
  const seen = new Set();
  const entries = Array.isArray(payload?.models) ? payload.models : [];
  for (const entry of entries) {
    if (!entry) continue;
    const id = String(entry.id ?? entry.model ?? "").trim();
    if (!id) continue;
    if (!seen.has(id)) {
      seen.add(id);
      models.push(id);
    }
    const info = {
      id,
      provider: String(entry.provider ?? ""),
      model: String(entry.model ?? id),
      available: entry.available !== false,
      status: String(entry.status ?? ""),
      contextWindow: Number.isFinite(Number(entry.context_window)) ? Number(entry.context_window) : 0,
      contextWindowSource: String(entry.context_window_source ?? ""),
      contextBudgetTokens: Number.isFinite(Number(entry.context_budget_tokens)) ? Number(entry.context_budget_tokens) : 0,
      maxOutput: Number.isFinite(Number(entry.max_output)) ? Number(entry.max_output) : 0,
      pricingSource: String(entry.pricing_source ?? ""),
      modality: String(entry.modality ?? ""),
      tools: String(entry.tools ?? ""),
      vision: String(entry.vision ?? ""),
      reasoning: String(entry.reasoning ?? ""),
      structuredOutputs: String(entry.structured_outputs ?? ""),
      rateLimit: String(entry.rate_limit ?? ""),
    };
    if (entry.input_price_per_million !== undefined && entry.input_price_per_million !== null) {
      info.inputPricePerMillion = Number(entry.input_price_per_million);
    }
    if (entry.output_price_per_million !== undefined && entry.output_price_per_million !== null) {
      info.outputPricePerMillion = Number(entry.output_price_per_million);
    }
    details[id] = info;
  }
  if (!models.length && Array.isArray(payload?.model_ids)) {
    for (const raw of payload.model_ids) {
      const id = String(raw ?? "").trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        models.push(id);
      }
    }
  }
  return { models, details };
}

function saAgentModelDirs(binary) {
  return [...new Set([
    settings.projectRoot,
    saAgentConfigDir(),
    ...saAgentExtraDirs(),
    path.dirname(binary),
  ].filter(Boolean))];
}

function listModelCatalogForAgent(agent) {
  if (agent === "sa-agent") {
    const binary = saAgentBinary();
    if (!binary) return { models: [], details: {} };
    const cacheKey = `sa-agent:${settings.projectRoot}`;
    const cached = modelsCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 60000) return { models: cached.models, details: cached.details ?? {} };
    const dirs = saAgentModelDirs(binary);
    for (const cwd of dirs) {
      try {
        const result = spawnSync(binary, ["-quiet", "-models-json"], {
          cwd,
          encoding: "utf8",
          timeout: 8000,
          env: { ...process.env, NO_COLOR: "1", SA_AGENT_GEMINI_DISCOVERY: process.env.SA_AGENT_GEMINI_DISCOVERY ?? "0" },
        });
        let jsonSupported = false;
        if (result.status === 0) {
          try {
            const parsed = parseSaAgentModelsJSON(result.stdout);
            jsonSupported = true;
            if (parsed.models.length) {
              modelsCache.set(cacheKey, { at: Date.now(), models: parsed.models, details: parsed.details });
              return parsed;
            }
          } catch {
            // ancien binaire ou sortie non JSON : essayer la liste texte ci-dessous
          }
        }
        if (!jsonSupported) {
          const legacy = spawnSync(binary, ["-quiet", "-p", "/models --list"], {
            cwd,
            encoding: "utf8",
            timeout: 8000,
            env: { ...process.env, NO_COLOR: "1", SA_AGENT_GEMINI_DISCOVERY: process.env.SA_AGENT_GEMINI_DISCOVERY ?? "0" },
          });
          const legacyModels = legacy.status === 0 ? parseSaAgentModelsOutput(legacy.stdout) : [];
          if (legacyModels.length) {
            const details = minimalModelDetails(legacyModels);
            modelsCache.set(cacheKey, { at: Date.now(), models: legacyModels, details });
            return { models: legacyModels, details };
          }
        }
      } catch {
        // modèles indisponibles dans ce répertoire, essayer le suivant
      }
    }
    return { models: [], details: {} };
  }
  if (agent === "opencode") {
    const cached = modelsCache.get("opencode");
    if (cached && Date.now() - cached.at < 60000) return { models: cached.models, details: cached.details ?? {} };
    try {
      const result = spawnSync("sh", ["-lc", "opencode models 2>/dev/null"], { encoding: "utf8", timeout: 8000 });
      const models = result.status === 0
        ? result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        : [];
      if (models.length) {
        const details = minimalModelDetails(models);
        modelsCache.set("opencode", { at: Date.now(), models, details });
        return { models, details };
      }
    } catch {
      // models unavailable
    }
  }
  return { models: [], details: {} };
}

function listModelsForAgent(agent) {
  return listModelCatalogForAgent(agent).models;
}

function applyUnifiedMcpToCommand(command, agent, runtime) {
  if (!runtime) return command;
  if (agent === "claude-code" && runtime.claudeMcpPath && /^claude\b/.test(command)) {
    return command.replace(/^claude\b/, `claude --mcp-config ${shellQuote(runtime.claudeMcpPath)}`);
  }
  return command;
}

function prepareUnifiedAgentRuntime(agent, skillsDir) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "source-browser-agent-"));
  const mcpBin = path.join(REPO_ROOT, "packages", "mcp-server", "bin", "source-mcp.mjs");
  const wsUrl = `ws://127.0.0.1:${hub?.actualPort ?? 4317}`;
  const env = {
    SOURCE_BROWSER_WS_URL: wsUrl,
    SOURCE_BROWSER_MCP_CONFIG: path.join(dir, "mcp.json"),
  };

  // Format unifié SA_agent / serveur MCP stdio.
  const saAgentMcp = {
    servers: [
      {
        name: "source-browser",
        transport: "stdio",
        command: ["node", mcpBin],
        env: { SOURCE_BROWSER_WS_URL: wsUrl },
        enabled: true,
        timeout_sec: 60,
      },
    ],
  };
  const saMcpPath = path.join(dir, "mcp.json");
  fs.writeFileSync(saMcpPath, `${JSON.stringify(saAgentMcp, null, 2)}\n`);
  env.SA_AGENT_MCP_CONFIG = saMcpPath;

  // Claude Code.
  const claudeMcpPath = path.join(dir, ".mcp.json");
  fs.writeFileSync(
    claudeMcpPath,
    `${JSON.stringify({ mcpServers: { "source-browser": { command: "node", args: [mcpBin], env: { SOURCE_BROWSER_WS_URL: wsUrl } } } }, null, 2)}\n`,
  );

  // OpenCode : configuration additionnelle fusionnée via son environnement officiel.
  env.OPENCODE_CONFIG_CONTENT = JSON.stringify({
    $schema: "https://opencode.ai/config.json",
    skills: { paths: [skillsDir] },
    mcp: {
      "source-browser": {
        type: "local",
        command: ["node", mcpBin],
        environment: { SOURCE_BROWSER_WS_URL: wsUrl },
        enabled: true,
        timeout: 60000,
      },
    },
  });

  // Codex : répertoire CODEX_HOME temporaire, config existante recopiée puis enrichie.
  try {
    const existingCodexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
    const codexHome = path.join(dir, "codex-home");
    fs.mkdirSync(codexHome, { recursive: true });
    for (const file of ["auth.json", "config.toml"]) {
      const src = path.join(existingCodexHome, file);
      if (!fs.existsSync(src)) continue;
      if (file === "auth.json") {
        fs.copyFileSync(src, path.join(codexHome, file));
        fs.chmodSync(path.join(codexHome, file), 0o600);
      } else {
        let toml = fs.readFileSync(src, "utf8");
        toml = toml.replace(/^\[mcp_servers\.source-browser\][\s\S]*?(?=^\[|(?![\s\S]))/gm, "").trimEnd();
        const quotedBin = JSON.stringify(mcpBin);
        const quotedWs = JSON.stringify(wsUrl);
        toml += `\n\n[mcp_servers.source-browser]\ncommand = "node"\nargs = [${quotedBin}]\nenv = { SOURCE_BROWSER_WS_URL = ${quotedWs} }\n`;
        fs.writeFileSync(path.join(codexHome, "config.toml"), toml);
      }
    }
    if (!fs.existsSync(path.join(codexHome, "config.toml"))) {
      fs.writeFileSync(
        path.join(codexHome, "config.toml"),
        `[mcp_servers.source-browser]\ncommand = "node"\nargs = [${JSON.stringify(mcpBin)}]\nenv = { SOURCE_BROWSER_WS_URL = ${JSON.stringify(wsUrl)} }\n`,
      );
    }
    env.CODEX_HOME = codexHome;
  } catch {
    // Codex n'est pas indispensable pour les autres agents
  }

  // Gemini CLI : GEMINI_CONFIG_DIR temporaire avec settings.json fusionné.
  try {
    const existingGeminiDir = process.env.GEMINI_CONFIG_DIR || path.join(os.homedir(), ".gemini");
    const geminiHome = path.join(dir, "gemini-home");
    fs.mkdirSync(geminiHome, { recursive: true });
    if (fs.existsSync(existingGeminiDir)) {
      for (const entry of fs.readdirSync(existingGeminiDir, { withFileTypes: true })) {
        if (entry.name === "settings.json" || entry.isDirectory()) continue;
        try {
          fs.symlinkSync(path.join(existingGeminiDir, entry.name), path.join(geminiHome, entry.name));
        } catch {
          // fichier facultatif
        }
      }
    }
    let settings = {};
    try {
      settings = JSON.parse(fs.readFileSync(path.join(existingGeminiDir, "settings.json"), "utf8"));
    } catch {
      settings = {};
    }
    if (!settings || typeof settings !== "object") settings = {};
    const mcpServers = settings.mcpServers && typeof settings.mcpServers === "object" ? settings.mcpServers : {};
    mcpServers["source-browser"] = {
      command: "node",
      args: [mcpBin],
      env: { SOURCE_BROWSER_WS_URL: wsUrl },
    };
    settings.mcpServers = mcpServers;
    fs.writeFileSync(path.join(geminiHome, "settings.json"), `${JSON.stringify(settings, null, 2)}\n`);
    env.GEMINI_CONFIG_DIR = geminiHome;
  } catch {
    // Gemini n'est pas indispensable pour les autres agents
  }

  return {
    dir,
    env,
    claudeMcpPath,
    cleanup() {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // nettoyage best-effort
      }
    },
  };
}

function listAvailableAgents() {
  const binaries = { opencode: "opencode", "claude-code": "claude", codex: "codex", gemini: "gemini", deepseek: "deepseek", generic: "sh" };
  const results = [{ id: "sa-agent", available: Boolean(saAgentBinary()), command: agentCommands()["sa-agent"] }];
  for (const [id, bin] of Object.entries(binaries)) {
    results.push({ id, available: Boolean(findExecutable(bin)), command: agentCommands()[id] });
  }
  return results;
}

function getWidgetFactory() {
  if (!widgetFactory) widgetFactory = createWidgetFactory({ storage: store, projectRoot: settings.projectRoot });
  widgetFactory.setProjectRoot(settings.projectRoot);
  return widgetFactory;
}

function widgetStatePayload() {
  const factory = getWidgetFactory();
  return {
    ...factory.bootstrap(),
    projectRoot: settings.projectRoot,
    framework: detectFramework(settings.projectRoot),
    actions: discoverProjectActions(settings.projectRoot),
    selection: hub?.latestSelection ?? null,
  };
}

async function reloadActiveAndWait() {
  const wc = getActiveWebContents();
  if (!wc) return false;
  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      wc.removeListener("did-finish-load", finish);
      resolve();
    };
    const timer = setTimeout(finish, 5000);
    wc.once("did-finish-load", finish);
    try {
      wc.reload();
    } catch {
      finish();
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 250));
  return true;
}

function registerIpc() {
  widgetFactory = createWidgetFactory({ storage: store, projectRoot: settings.projectRoot });
  ipcMain.handle("app:info", () => ({
    projectRoot: settings.projectRoot,
    platform: process.platform,
    versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome },
    sessionId: currentSessionId,
    mcpPort: hub?.actualPort ?? null,
  }));

  ipcMain.handle("window:control", (_event, action) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    switch (action) {
      case "minimize":
        mainWindow.minimize();
        break;
      case "maximize":
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
        break;
      case "close":
        mainWindow.close();
        break;
      case "fullscreen":
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
        break;
      default:
        return { ok: false, reason: "unknown-action" };
    }
    return { ok: true };
  });

  ipcMain.handle("app:edit", (_event, action) => {
    const target = webContents.getFocusedWebContents() ?? mainWindow?.webContents;
    if (!target || target.isDestroyed()) return { ok: false };
    switch (action) {
      case "undo":
        target.undo();
        break;
      case "redo":
        target.redo();
        break;
      case "cut":
        target.cut();
        break;
      case "copy":
        target.copy();
        break;
      case "paste":
        target.paste();
        break;
      case "selectAll":
        target.selectAll();
        break;
      default:
        return { ok: false, reason: "unknown-action" };
    }
    return { ok: true };
  });

  ipcMain.handle("file:readDataUrl", (_event, filePath) => {
    if (!filePath || typeof filePath !== "string") throw new Error("Chemin de fichier requis");
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch {
      throw new Error("Fichier introuvable");
    }
    if (!stat.isFile()) throw new Error("Le chemin n'est pas un fichier");
    if (stat.size > 25 * 1024 * 1024) throw new Error("Fichier trop volumineux (25 Mo maximum)");
    const mimeByExt = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".svg": "image/svg+xml",
      ".bmp": "image/bmp",
      ".html": "text/html",
      ".htm": "text/html",
      ".css": "text/css",
    };
    const mime = mimeByExt[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
    return { ok: true, mime, dataUrl: `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}` };
  });

  ipcMain.handle("project:defaultRoot", () => ({ projectsRoot: projectsRoot() }));

  ipcMain.handle("project:pickDirectory", async (_event, { defaultPath: preferred = null } = {}) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Choisir le dossier de travail du projet",
      defaultPath: preferred || projectsRoot(),
      properties: ["openDirectory", "createDirectory"],
    });
    return { canceled: result.canceled, path: result.filePaths?.[0] ?? null };
  });

  ipcMain.handle("project:create", async (_event, payload = {}) => {
    const created = scaffoldProject({
      name: payload.name,
      template: payload.template ?? "html-css",
      parentDir: payload.parentDir || null,
    });
    const info = activateProjectRoot(created.root);
    let session = null;
    if (store) {
      session = store.createSession({
        title: created.name,
        url: created.entryUrl,
        projectRoot: created.root,
        tabId: payload.tabId ?? null,
      });
      currentSessionId = session.id;
    }
    return {
      canceled: false,
      created: true,
      name: created.name,
      template: created.template,
      entryUrl: created.entryUrl,
      sessionId: session?.id ?? currentSessionId,
      sessions: store?.listAgentConversations(30) ?? [],
      ...info,
      project: info,
    };
  });

  ipcMain.handle("project:switch", async (_event, { projectRoot } = {}) => {
    const root = path.resolve(String(projectRoot ?? ""));
    if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
      throw new Error(`Projet introuvable : ${projectRoot ?? ""}`);
    }
    const info = activateProjectRoot(root);
    return { canceled: false, ...info, project: info };
  });

  ipcMain.handle("project:choose", async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory"], title: "Choisir le projet à inspecter" });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const root = result.filePaths[0];
    const info = activateProjectRoot(root);
    let session = null;
    if (store) {
      session = store.createSession({ title: path.basename(root), url: projectHTML(root, 'index.html'), projectRoot: root });
      currentSessionId = session.id;
    }
    return { canceled: false, entryUrl: session?.url || 'about:blank', sessionId: session?.id ?? currentSessionId, sessions: store?.listAgentConversations(30) ?? [], ...info, project: info };
  });

  ipcMain.handle("project:detect", () => ({
    projectRoot: settings.projectRoot,
    framework: detectFramework(settings.projectRoot),
    defaultTestCommand:
      detectFramework(settings.projectRoot) === "flutter"
        ? "flutter test"
        : detectFramework(settings.projectRoot) === "django"
          ? "python manage.py test"
          : "npm test",
  }));

  ipcMain.handle("project:files", () => {
    const root = settings.projectRoot;
    const files = listProjectFiles(root, { maxFiles: 800 }).map((file) => path.relative(root, file).split(path.sep).join("/"));
    return { projectRoot: root, files };
  });

  ipcMain.handle("context:pickFiles", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Ajouter un fichier au contexte",
      defaultPath: settings.projectRoot,
      properties: ["openFile", "multiSelections"],
    });
    return { canceled: result.canceled, filePaths: result.filePaths ?? [] };
  });

  ipcMain.handle("webview:attach", (_event, webContentsId) => attachWebview(Number(webContentsId)));
  ipcMain.handle("webview:active", (_event, webContentsId) => {
    activeWebContentsId = Number(webContentsId);
    return { ok: true };
  });

  ipcMain.handle("inspect:enable", async () => {
    const enabled = await executeInActive(buildEnableScript());
    emitToRenderer("inspect:mode", { enabled: true });
    return { enabled: Boolean(enabled) };
  });

  ipcMain.handle("inspect:disable", async () => {
    await executeInActive(buildDisableScript());
    emitToRenderer("inspect:mode", { enabled: false });
    return { enabled: false };
  });

  ipcMain.handle("inspect:getSelection", () => hub.latestSelection ?? null);
  ipcMain.handle("inspect:clear", async () => {
    await executeInActive("(() => { window.__sourceBrowserInspector?.clear?.(); return true; })()");
    hub.latestSelection = null;
    hub.broadcast({ type: "event", event: "selection", payload: null });
    emitToRenderer("selection:update", null);
    return { ok: true };
  });
  ipcMain.handle("inspect:reload", async () => {
    const wc = getActiveWebContents();
    if (wc) wc.reload();
    return { ok: Boolean(wc) };
  });

  ipcMain.handle('preview:bind', (_event, sessionId) => {
    if (!store || sessionId !== currentSessionId) throw new Error('Conversation inactive');
    const wc = getActiveWebContents();
    const url = sessionPreview({ preview_url: wc?.getURL(), project_root: settings.projectRoot });
    if (!url || !store.saveSessionPreview(sessionId, settings.projectRoot, url)) throw new Error('Aperçu non disponible pour ce projet.');
    return url;
  });

  ipcMain.handle("inspect:applyStyle", async (_event, { selector, property, value }) => {
    if (!selector || !property || value === undefined) throw new Error("Sélecteur, propriété et valeur requis");
    const id = currentSessionId;
    const url = getActiveWebContents()?.getURL();
    await executeInActive(buildApplyStyleScript(selector, property, value));
    if (currentSessionId !== id || !url || url !== getActiveWebContents()?.getURL()) throw new Error('Aperçu modifié pendant l’édition');
    const valid = sessionPreview({ project_root: settings.projectRoot, preview_url: url });
    if (valid) store?.saveSessionPreview(id, settings.projectRoot, valid);
    const edit = store
      ? store.addEdit({ sessionId: id, selector, property, value, sourceFile: valid })
      : { selector, property, value };
    emitToRenderer("edits:update", store ? store.listEdits(currentSessionId, 50) : [edit]);
    return { ok: true, edit };
  });

  ipcMain.handle("source:find", async (_event, payload = {}) => {
    const context = payload.context ?? hub.latestSelection?.context ?? null;
    if (!context) throw new Error("Aucune sélection active");
    return mapElementToSources(context, payload.projectRoot ?? settings.projectRoot, {
      framework: payload.framework ?? "auto",
      limit: payload.limit ?? 5,
    });
  });

  ipcMain.handle("skills:list", () => {
    const manifest = getManifest();
    return { skillsDir: path.relative(REPO_ROOT, skillsDirFor(settings.projectRoot)), count: manifest.count, skills: manifest.skills };
  });

  ipcMain.handle("skills:select", async (_event, query = {}) => {
    const manifest = getManifest();
    const result = selectSkills(manifest, createSelectQuery(query), { limit: query.limit ?? 5 });
    if (store && query.task) {
      try {
        store.addSkillRun({ sessionId: currentSessionId, task: query.task, selected: result.selected.map((entry) => entry.skill) });
      } catch {
        // history best-effort
      }
    }
    return result;
  });

  ipcMain.handle("skills:show", (_event, id) => {
    const dir = skillsDirFor(settings.projectRoot);
    const file = path.join(dir, id, "SKILL.md");
    if (!fs.existsSync(file)) throw new Error(`Compétence introuvable: ${id}`);
    return { id, content: fs.readFileSync(file, "utf8") };
  });

  ipcMain.handle("design:catalog", (_event, query = {}) => designCatalogPayload(query));

  ipcMain.handle("design:get", (_event, payload = {}) => {
    const id = typeof payload === "string" ? payload : payload.id ?? payload.resourceId;
    return designGetPayload(id, { record: typeof payload === "object" && payload !== null ? payload.record !== false : true });
  });

  ipcMain.handle("design:sources", () => designSourcesPayload());

  ipcMain.handle("design:toggleFavorite", (_event, resourceId) => {
    const id = String(resourceId ?? "").trim();
    if (!designLibrary.get(id)) throw new Error(`Ressource Design Library introuvable: ${id}`);
    if (!store) throw new Error("Stockage local indisponible");
    const result = store.toggleDesignFavorite(id);
    store.addDesignHistory({ resourceId: id, action: result.favorited ? "favorite" : "unfavorite" });
    return { ...result, favoriteIds: store.listDesignFavorites() };
  });

  ipcMain.handle("design:collections", () => ({
    collections: store?.listDesignCollections() ?? [],
    history: store?.listDesignHistory(30) ?? [],
    favoriteIds: store?.listDesignFavorites() ?? [],
  }));

  ipcMain.handle("design:collection:create", (_event, payload = {}) => {
    if (!store) throw new Error("Stockage local indisponible");
    const collection = store.createDesignCollection({ name: payload.name, description: payload.description });
    store.addDesignHistory({ action: "collection-create", metadata: { collectionId: collection.id, name: collection.name } });
    return { collection, collections: store.listDesignCollections() };
  });

  ipcMain.handle("design:collection:add", (_event, { collectionId, resourceId } = {}) => {
    if (!store) throw new Error("Stockage local indisponible");
    if (!designLibrary.get(resourceId)) throw new Error(`Ressource Design Library introuvable: ${resourceId}`);
    const result = store.addDesignCollectionItem(collectionId, resourceId);
    store.addDesignHistory({ resourceId, action: "collection-add", metadata: { collectionId: Number(collectionId) } });
    return { ...result, collections: store.listDesignCollections() };
  });

  ipcMain.handle("design:collection:remove", (_event, { collectionId, resourceId } = {}) => {
    if (!store) throw new Error("Stockage local indisponible");
    const result = store.removeDesignCollectionItem(collectionId, resourceId);
    store.addDesignHistory({ resourceId, action: "collection-remove", metadata: { collectionId: Number(collectionId) } });
    return { ...result, collections: store.listDesignCollections() };
  });

  ipcMain.handle("design:collection:delete", (_event, collectionId) => {
    if (!store) throw new Error("Stockage local indisponible");
    const result = store.deleteDesignCollection(collectionId);
    store.addDesignHistory({ action: "collection-delete", metadata: { collectionId: Number(collectionId) } });
    return { ...result, collections: store.listDesignCollections() };
  });

  ipcMain.handle("design:history", (_event, limit = 30) => ({
    history: store?.listDesignHistory(limit) ?? [],
    imports: store?.listDesignImports(limit) ?? [],
  }));
  ipcMain.handle("design:import", (_event, { resourceId } = {}) => designImportPayload(resourceId));

  ipcMain.handle("design:prompt", (_event, { resourceIds = [], instruction = "" } = {}) => {
    const ids = Array.isArray(resourceIds) ? resourceIds : [resourceIds];
    const resources = ids.map((id) => designLibrary.get(id)?.resource).filter(Boolean);
    if (!resources.length) throw new Error("Sélectionnez au moins une maquette ou référence");
    const prompt = designLibrary.buildPrompt(resources, { instruction });
    store?.addDesignHistory({ action: "prompt", resourceId: resources[0].id, metadata: { ids: resources.map((entry) => entry.id), count: resources.length } });
    return { prompt, count: resources.length, ids: resources.map((entry) => entry.id) };
  });

  ipcMain.handle("design:record", (_event, { resourceId = null, action, metadata = null } = {}) => {
    if (!action || !String(action).trim()) throw new Error("Action Design Library requise");
    if (resourceId && !designLibrary.get(resourceId)) throw new Error(`Ressource Design Library introuvable: ${resourceId}`);
    return store?.addDesignHistory({ resourceId, action: String(action), metadata }) ?? { resourceId, action, metadata, createdAt: new Date().toISOString() };
  });

  ipcMain.handle("git:diff", async (_event, payload = {}) => {
    const cwd = payload.projectRoot ?? settings.projectRoot;
    const status = await runShellStreaming({ command: "git status --short", cwd, channel: "__noop__", requestId: null });
    if (!status.ok && status.stderr) return { projectRoot: cwd, status: "", diff: "", error: status.stderr.trim() };
    const diffArgs = payload.file ? `git diff --no-color -- ${JSON.stringify(payload.file)}` : "git diff --no-color";
    const diff = await runShellStreaming({ command: diffArgs, cwd, channel: "__noop__", requestId: null });
    return { projectRoot: cwd, status: status.stdout.trim(), diff: diff.stdout || diff.stderr };
  });

  ipcMain.handle("tests:run", async (_event, { command, requestId }) => {
    if (!command || !String(command).trim()) throw new Error("Commande de test requise");
    const result = await runShellStreaming({
      command: String(command),
      cwd: settings.projectRoot,
      channel: "tests:output",
      requestId,
    });
    emitToRenderer("tests:done", { requestId, ...result });
    return result;
  });

  const agentSessionsPayload = () => ({
    sessions: store?.listAgentConversations(100) ?? [],
    currentSessionId,
  });

  ipcMain.handle("agent:sessions", () => agentSessionsPayload());
  ipcMain.handle("agent:session:new", (_event, payload = {}) => {
    if (!store) throw new Error("Stockage local indisponible");
    const session = store.createSession({
      title: payload.title || path.basename(settings.projectRoot) || "Session",
      url: payload.url ?? "",
      projectRoot: settings.projectRoot,
      tabId: payload.tabId ?? null,
    });
    currentSessionId = session.id;
    return { ...agentSessionsPayload(), sessionId: session.id, projectRoot: settings.projectRoot, messages: [] };
  });
  ipcMain.handle("agent:session:select", (_event, { sessionId } = {}) => {
    if (!store) throw new Error("Stockage local indisponible");
    const id = Number(sessionId);
    const session = Number.isSafeInteger(id) ? store.getSession(id) : null;
    if (!session) throw new Error(`Session introuvable: ${sessionId}`);
    if (id !== currentSessionId && activeProcesses.size) throw new Error('Une mission est en cours.');
    const missingProject = Boolean(session.project_root && !fs.statSync(session.project_root, { throwIfNoEntry: false })?.isDirectory());
    if (!missingProject && session.project_root && session.project_root !== settings.projectRoot) activateProjectRoot(session.project_root);
    if (currentSessionId !== id) {
      pendingPreviewOpen = false;
      startProjectWatcher(settings.projectRoot);
    }
    currentSessionId = id;
    return {
      ...agentSessionsPayload(),
      sessionId: id,
      title: session.title ?? "",
      url: missingProject ? '' : sessionPreview(session),
      missingProject,
      tabId: session.tab_id ?? null,
      projectRoot: session.project_root ?? session.projectRoot ?? null,
      edits: store.listEdits(id, 100).reverse(),
      messages: store.listAgentMessages(id, -1).reverse(),
    };
  });

  ipcMain.handle("agent:list", () => {
    const agents = listAvailableAgents();
    const configured = settings.agent;
    const configuredAvailable = agents.find((entry) => entry.id === configured && entry.available);
    const preferred =
      configuredAvailable?.id ??
      agents.find((entry) => entry.available && entry.id !== "generic")?.id ??
      "generic";
    return { agents, defaultAgent: preferred };
  });
  ipcMain.handle("agent:setDefault", (_event, agent) => {
    settings.agent = agent;
    saveSettings();
    return { agent };
  });

  ipcMain.handle("agent:models", (_event, agent = "opencode") => {
    const catalog = listModelCatalogForAgent(agent);
    const selected = settings.agentModels?.[agent] ?? "";
    return { agent, models: catalog.models, details: catalog.details, selected };
  });

  ipcMain.handle("agent:setModel", (_event, { agent, model } = {}) => {
    if (!agent) throw new Error("Agent requis");
    settings.agentModels = { ...(settings.agentModels ?? {}), [agent]: model || "" };
    saveSettings();
    return { agent, model: model || "" };
  });

  ipcMain.handle("agent:send", async (_event, payload = {}) => {
    const { agent = "generic", instruction, context = null, elements = [], skills = [], files = [], visualEdits = [], model: requestedModel, mode = "ai-edit", requestId, designContext = "", tabUrl = "", tabTitle = "" } = payload;
    const runSession = currentSessionId;
    const runRoot = settings.projectRoot;
    const saved = store?.getSession(runSession);
    if (payload.sessionId && payload.sessionId !== runSession || saved?.project_root && saved.project_root !== runRoot) {
      throw new Error('La session active ne correspond plus au projet. Rouvrez la conversation.');
    }
    if (store && currentSessionId) {
      try {
        store.updateSession(currentSessionId, {
          projectRoot: runRoot,
          ...(payload.tabId ? { tabId: String(payload.tabId) } : {}),
          ...(tabTitle ? { title: String(tabTitle) } : {}),
        });
      } catch {
        // mise à jour d'onglet best-effort
      }
    }
    let effectiveSkills = Array.isArray(skills) ? skills : [];
    if (!effectiveSkills.length && instruction) {
      try {
        const auto = selectSkills(getManifest(), createSelectQuery({
          task: instruction,
          mode,
          framework: detectFramework(settings.projectRoot),
          agent,
          selection: Boolean(context || elements.length),
          files: Array.isArray(files) && files.length ? files.join(",") : undefined,
        }), { limit: 4 });
        effectiveSkills = auto.selected.map((entry) => ({ skill: entry.skill, reason: entry.reasons?.[0] ?? "sélection automatique" }));
      } catch {
        // selection best effort
      }
    }
    if (!instruction || !String(instruction).trim()) throw new Error("Instruction requise");
    const commands = agentCommands();
    const baseCommand = commands[agent];
    if (!baseCommand) throw new Error(`Agent inconnu: ${agent}`);
    const model = requestedModel ?? settings.agentModels?.[agent] ?? "";
    const screenshotPath = context?.screenshotPath ?? null;
    const resolvedSkillsDir = skillsDirFor(settings.projectRoot);
    const runtime = prepareUnifiedAgentRuntime(agent, resolvedSkillsDir);
    const resolvedBase = applyUnifiedMcpToCommand(
      resolveCommandBinary(applyModelToCommand(baseCommand, agent, model), agent),
      agent,
      runtime,
    );
    const command = applyScreenshotToCommand(
      ensureOpencodeJsonCommand(resolvedBase, agent),
      agent,
      screenshotPath,
    );
    const jsonTrace = (agent === "opencode" && /--format(?:=|\s+)json\b/.test(command)) ||
      (agent === "sa-agent" && /(?:^|\s)-events(?:\s|$)/.test(command));
    const skillsWithPaths = effectiveSkills.map((skill) => {
      const id = skill.skill ?? skill.id;
      const skillPath = skill.path || path.join(resolvedSkillsDir, id, "SKILL.md");
      let content = null;
      try {
        content = fs.readFileSync(skillPath, "utf8").slice(0, 12000);
      } catch {
        content = null;
      }
      return { ...skill, path: skillPath, content };
    });
    const selectedElements = [];
    const pushSelectedElement = (element) => {
      if (!element || typeof element !== "object") return;
      if (selectedElements.some((entry) => entry === element || (entry.selector && entry.selector === element.selector))) return;
      selectedElements.push(element);
    };
    if (context) pushSelectedElement(context);
    for (const element of Array.isArray(elements) ? elements : []) pushSelectedElement(element);
    const previousMessages = store && currentSessionId ? store.listAgentMessages(currentSessionId, 12).reverse() : [];
    const conversationHistory = [];
    for (const entry of previousMessages) {
      const previousInstruction = String(entry?.instruction ?? "").trim();
      const previousResponse = String(entry?.response ?? "").trim();
      if (previousInstruction) conversationHistory.push({ role: "user", content: clampText(previousInstruction, 4000) });
      if (previousResponse) conversationHistory.push({ role: "assistant", content: clampText(previousResponse, 6000) });
    }
    const prompt = buildAgentPrompt({
      instruction,
      context,
      elements: selectedElements,
      skills: skillsWithPaths,
      files,
      visualEdits,
      history: conversationHistory,
      injectedContext: String(designContext ?? ""),
      projectRoot: settings.projectRoot,
      skillsDir: resolvedSkillsDir,
      mode,
    });
    const promptFile = path.join(runtime.dir, "prompt.md");
    fs.writeFileSync(promptFile, prompt);
    const message = store
      ? store.addAgentMessage({ sessionId: currentSessionId, agent, instruction, context: sanitizeContextForStorage(context), status: "running" })
      : null;
    emitToRenderer("agent:output", {
      requestId,
      stream: "meta",
      text: "",
      command,
      agent,
      model,
      mode,
      projectRoot: settings.projectRoot,
      skills: skillsWithPaths.length,
    });
    const trace = createAgentTraceSession({ requestId, command, jsonMode: jsonTrace });
    trace.start();
    const beforeRun = snapshotProjectSources(runRoot);
    const agentEnv = {
      ...runtime.env,
      PROMPT_FILE: promptFile,
      SOURCE_BROWSER_PROJECT_ROOT: settings.projectRoot,
      SOURCE_BROWSER_SKILLS_DIR: resolvedSkillsDir,
      SOURCE_BROWSER_SCREENSHOT: screenshotPath ?? "",
    };
    if (agent === "sa-agent") {
      const configDir = saAgentConfigDir();
      if (configDir) agentEnv.SA_AGENT_CONFIG_DIR = configDir;
      const allowedMcpTools = [
        "capabilities_list", "desktop_status", "workspace_info", "project_explore", "source_find", "git_diff", "history_list",
        "inspect_get_selection", "inspect_enable", "inspect_disable", "inspect_select", "inspect_apply_style", "inspect_clear",
        "browser_state", "browser_navigate", "browser_get_dom", "browser_evaluate", "browser_screenshot", "browser_console",
        "browser_soft_refresh", "browser_reload", "browser_set_viewport", "browser_click", "browser_type",
        "skills_list", "skills_select", "skills_load",
        "design_sources", "design_search", "design_get", "design_prompt", "design_favorite", "design_collections", "design_history",
        "widget_list_definitions", "widget_list_instances", "widget_discover_actions", "widget_create_from_description", "widget_update_instance",
        "widget_apply_instruction", "widget_apply_effect", "widget_remove_effect", "widget_save_preset", "widget_generate_code",
        "widget_list_placements", "widget_preview_placement", "widget_commit_placement", "widget_undo_placement",
      ].map((tool) => `mcp_source_browser_${tool}`);
      agentEnv.SA_AGENT_AUTO_APPROVE = [
        "ecrire_fichier", "modifier_fichier", "fast_check", "capturer_interface", ...allowedMcpTools,
      ].join(",");
      agentEnv.AGENT_MAX_STEPS = String(
        settings.agentMaxSteps ?? process.env.SOURCE_BROWSER_AGENT_MAX_STEPS ?? process.env.AGENT_MAX_STEPS ?? 80,
      );
    }
    if (Buffer.byteLength(prompt, "utf8") <= 60000) agentEnv.PROMPT = prompt;
    const runTimeoutMs = agentTimeoutMs(agent);
    const result = await runShellStreaming({
      command,
      cwd: settings.projectRoot,
      env: agentEnv,
      channel: "agent:output",
      requestId,
      processKey: requestId,
      timeoutMs: runTimeoutMs,
      onStdoutChunk: (text) => trace.onStdoutChunk(text),
    });
    trace.finish();
    if (runSession === currentSessionId && runRoot === settings.projectRoot) {
      const changed = [...snapshotProjectSources(runRoot)]
        .filter(([file, stamp]) => beforeRun.get(file) !== stamp)
        .map(([file]) => path.relative(runRoot, file).split(path.sep).join('/'));
      const visual = changed.filter(file => /\.(html?|css|scss|sass|less|[jt]sx?|vue|svelte|svg)$/i.test(file));
      if (visual.length) {
        const sync = await emitPreviewSync(visual, 'agent-end', { requestId }).catch(() => null);
        const html = visual.find(file => /\.html?$/i.test(file));
        const file = projectHTML(runRoot, html);
        const url = file && !/^(react|vue|svelte|django)$/.test(detectFramework(runRoot)) ? file : sync?.ok && sync.target;
        if (url) store?.saveSessionPreview(runSession, runRoot, url);
      }
    }
    const displayStdout = trace.getTranscript();
    const hadAgentError = trace.getEvents().some((event) => event.kind === "error");
    if (result.canceled) {
      trace.addTrace("status", "Agent interrompu", "Exécution arrêtée par l'utilisateur.", "error");
    } else if (result.ok && !hadAgentError) {
      trace.addTrace("status", "Agent terminé", "Exécution terminée avec succès.", "done");
    } else if (hadAgentError && result.ok) {
      trace.addTrace("status", "Échec de l'agent", "L'agent a signalé une erreur pendant l'exécution.", "error");
    } else {
      trace.addTrace("status", "Échec de l'agent", result.timedOut
        ? `Délai maximal dépassé (${Math.round(runTimeoutMs / 60000)} min) : l'agent a été interrompu.`
        : `Code de sortie : ${result.code ?? "inconnu"}`, "error");
    }
    const finalResult = { ...result, ok: result.ok && !hadAgentError, stdout: displayStdout || result.stdout };
    runtime.cleanup();
    if (store && message) {
      store.updateAgentMessage(message.id, {
        response: `${finalResult.stdout}${result.stderr}`.slice(0, 20000),
        status: result.canceled ? 'canceled' : result.timedOut ? 'timeout' : finalResult.ok ? 'done' : 'failed',
      });
    }
    emitToRenderer("agent:done", { requestId, ...finalResult });
    return finalResult;
  });

  ipcMain.handle("agent:cancel", (_event, requestId) => {
    let key = requestId && activeProcesses.has(requestId) ? requestId : null;
    if (!key) {
      const keys = [...activeProcesses.keys()];
      key = keys[keys.length - 1] ?? null;
    }
    const entry = key ? activeProcesses.get(key) : null;
    if (!entry) return { ok: false, reason: "not-running" };
    entry.cancel();
    return { ok: true, requestId: key };
  });

  ipcMain.handle("history:list", () => {
    if (!store) return { sessions: [], selections: [], edits: [], agentMessages: [], skillRuns: [] };
    return {
      sessions: store.listSessions(20),
      selections: store.listSelections(currentSessionId, 30),
      edits: store.listEdits(currentSessionId, 50),
      agentMessages: store.listAgentMessages(currentSessionId, 20),
      skillRuns: store.listSkillRuns(currentSessionId, 30),
    };
  });

  ipcMain.handle("shell:openExternal", (_event, url) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { ok: true };
  });

  ipcMain.handle("widget:bootstrap", () => widgetStatePayload());
  ipcMain.handle("widget:actions", () => discoverProjectActions(settings.projectRoot));
  ipcMain.handle("widget:describe", (_event, payload = {}) => {
    const text = String(payload.text ?? "").trim();
    if (!text) throw new Error("Description du widget requise");
    const factory = getWidgetFactory();
    const result = factory.createFromDescription(text, { availableActions: discoverProjectActions(settings.projectRoot).actions });
    const folder = materializeWidgetWorkspace(result.instance);
    return { ...result, folder, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:instruction", (_event, { instanceId, text } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.applyInstruction(instanceId, String(text ?? ""));
    return { ...result, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:model:save", (_event, payload = {}) => {
    const factory = getWidgetFactory();
    const model = payload.modelId
      ? factory.updateModel(payload.modelId, payload.patch ?? payload, { bumpVersion: payload.bumpVersion !== false })
      : factory.createModel(payload);
    return { model, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:model:delete", (_event, { modelId, force = false } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.deleteModel(modelId, { force: Boolean(force) });
    return { ...result, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:model:impact", (_event, { instanceId } = {}) => getWidgetFactory().previewModelUpdate(instanceId));
  ipcMain.handle("widget:instance:create", (_event, payload = {}) => {
    const factory = getWidgetFactory();
    const instance = factory.createInstance(payload);
    const folder = materializeWidgetWorkspace(instance);
    return { instance, folder, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:instance:update", (_event, { instanceId, patch = {}, mode = "instance", variantName = null } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.updateInstanceWithMode(instanceId, patch, mode, { variantName });
    return { ...result, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:instance:delete", (_event, { instanceId } = {}) => {
    const factory = getWidgetFactory();
    factory.deleteInstance(instanceId);
    return { ok: true, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:instance:duplicate", (_event, { instanceId } = {}) => {
    const factory = getWidgetFactory();
    const instance = factory.duplicateInstance(instanceId);
    const folder = materializeWidgetWorkspace(instance);
    return { instance, folder, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:instance:variant", (_event, { instanceId, name = null } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.createVariantFromInstance(instanceId, name);
    return { ...result, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:child:add", (_event, { parentId, spec = {} } = {}) => {
    const factory = getWidgetFactory();
    const child = factory.addChild(parentId, spec);
    return { child, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:child:remove", (_event, { parentId, childId } = {}) => {
    const factory = getWidgetFactory();
    factory.removeChild(parentId, childId);
    return { ok: true, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:child:reorder", (_event, { parentId, slot, orderedIds = [] } = {}) => {
    const factory = getWidgetFactory();
    const children = factory.reorderChildren(parentId, slot, orderedIds);
    return { children, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:effect:apply", (_event, { instanceId, effect, presetId = null } = {}) => {
    const factory = getWidgetFactory();
    const instance = factory.applyEffect(instanceId, effect, { presetId });
    return { instance, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:effect:remove", (_event, { instanceId, effectId } = {}) => {
    const factory = getWidgetFactory();
    const instance = factory.removeEffect(instanceId, effectId);
    return { instance, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:preset:save", (_event, { name, effect } = {}) => {
    const factory = getWidgetFactory();
    const preset = factory.saveEffectPreset({ name, effect });
    return { preset, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:preset:delete", (_event, { presetId } = {}) => {
    const factory = getWidgetFactory();
    factory.deletePreset(presetId);
    return { ok: true, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:code", (_event, { instanceId, target = "html", options = {} } = {}) => {
    const factory = getWidgetFactory();
    return factory.generateInstance(instanceId, target, options);
  });
  ipcMain.handle("widget:placement:preview", async (_event, { instanceId, selection = null, position = "after", scope = null, framework = "static" } = {}) => {
    const factory = getWidgetFactory();
    const targetSelection = selection ?? hub?.latestSelection ?? null;
    if (!targetSelection) throw new Error("Sélectionnez une cible dans la page avant de prévisualiser le placement");
    const placement = factory.previewPlacement({ instanceId, selection: targetSelection, position, scope, framework });
    let domPreview = { ok: false, error: "no-webview" };
    if (placement.status === "preview") {
      try {
        domPreview = await executeInActive(buildPreviewScript({
          html: placement.preview.html,
          css: placement.preview.css,
          js: placement.preview.js,
          selector: placement.target.selector,
          position: placement.requestedPosition,
          slot: placement.slot,
          instanceId: placement.instanceId,
        }));
      } catch (error) {
        domPreview = { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    } else {
      try {
        await executeInActive(buildRemovePreviewScript());
      } catch {
        // preview cleanup is best-effort
      }
    }
    return { placement, domPreview, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:placement:reposition", async (_event, { placementId, position = "after", scope = null } = {}) => {
    const factory = getWidgetFactory();
    const previous = factory.getPlacement(placementId);
    if (!previous) throw new Error(`Placement introuvable: ${placementId}`);
    const selection = {
      context: previous.target?.context ?? { selector: previous.target?.selector },
      probableSource: previous.source?.file
        ? { framework: previous.framework, candidates: [{ file: previous.source.file, line: previous.source.line, framework: previous.framework, confidence: "high" }] }
        : null,
    };
    const placement = factory.previewPlacement({
      instanceId: previous.instanceId,
      selection,
      position,
      scope,
      framework: previous.framework,
    });
    if (previous.status === "preview") factory.undoPlacement(previous.id);
    let domPreview = { ok: false, error: "no-webview" };
    if (placement.status === "preview") {
      try {
        domPreview = await executeInActive(buildPreviewScript({
          html: placement.preview.html,
          css: placement.preview.css,
          js: placement.preview.js,
          selector: placement.target.selector,
          position: placement.requestedPosition,
          slot: placement.slot,
          instanceId: placement.instanceId,
        }));
      } catch (error) {
        domPreview = { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    }
    return { placement, domPreview, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:placement:clear", async (_event, { placementId = null } = {}) => {
    try {
      await executeInActive(buildRemovePreviewScript());
    } catch {
      // no attached page
    }
    if (placementId) {
      const factory = getWidgetFactory();
      const placement = factory.getPlacement(placementId);
      if (placement && placement.status === "preview") factory.undoPlacement(placementId);
    }
    return { ok: true, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:placement:commit", async (_event, { placementId } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.commitPlacement(placementId);
    const reloaded = await reloadActiveAndWait();
    let verification = { presence: "unverified", checkedAt: new Date().toISOString(), reloaded };
    let screenshot = null;
    if (reloaded) {
      try {
        const count = result.placement.insertion?.insertedCount ?? 1;
        const check = await executeInActive(buildVerifyInsertedScript({
          instanceId: result.placement.instanceId,
          selector: result.placement.target.selector,
          position: result.placement.position,
          count,
        }));
        verification = {
          presence: check?.ok ? "present" : "not-found",
          count: check?.count ?? 0,
          expected: count,
          targetFound: Boolean(check?.targetFound),
          url: check?.url ?? null,
          reloaded: true,
          checkedAt: new Date().toISOString(),
        };
        screenshot = await captureActiveViewportScreenshot().catch(() => null);
      } catch (error) {
        verification = { presence: "unverified", error: error instanceof Error ? error.message : String(error), reloaded: true, checkedAt: new Date().toISOString() };
      }
    }
    const placement = factory.setPlacementVerification(placementId, verification);
    return { ...result, placement, verification, screenshot, reloaded, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:placement:undo", async (_event, { placementId } = {}) => {
    const factory = getWidgetFactory();
    const result = factory.undoPlacement(placementId);
    let reloaded = false;
    let verification = result.placement.verification;
    if (result.placement.status === "undone" && result.removed) {
      reloaded = await reloadActiveAndWait();
      if (reloaded) {
        try {
          const check = await executeInActive(`(() => { const nodes = Array.from(document.querySelectorAll('[data-widget-instance="${String(result.placement.instanceId).replace(/"/g, "")}"]')); return { ok: nodes.length === 0, count: nodes.length, url: location.href }; })()`);
          verification = { presence: check?.ok ? "absent" : "still-present", count: check?.count ?? 0, reloaded: true, checkedAt: new Date().toISOString() };
        } catch (error) {
          verification = { presence: "unverified", error: error instanceof Error ? error.message : String(error), reloaded: true, checkedAt: new Date().toISOString() };
        }
      }
    }
    const placement = factory.setPlacementVerification(placementId, verification);
    return { ...result, placement, verification, reloaded, state: widgetStatePayload() };
  });
  ipcMain.handle("widget:placement:list", () => getWidgetFactory().listPlacements());
  ipcMain.handle("inspect:select", async (_event, { selector, additive = false } = {}) => {
    if (!selector) throw new Error("Sélecteur requis");
    const ok = await executeInActive(buildSelectScript(selector, Boolean(additive)));
    return { ok: Boolean(ok) };
  });
}

function setupHub() {
  hub = new SelectionHub({
    port: Number(process.env.SOURCE_BROWSER_MCP_PORT || 4317),
    host: "127.0.0.1",
  });
  hub.setHandler(async (action, payload) => {
    switch (action) {
      case "inspect.getSelection":
        return hub.latestSelection ?? null;
      case "inspect.enable": {
        const enabled = await executeInActive(buildEnableScript());
        emitToRenderer("inspect:mode", { enabled: true });
        return { enabled: Boolean(enabled) };
      }
      case "inspect.disable": {
        await executeInActive(buildDisableScript());
        emitToRenderer("inspect:mode", { enabled: false });
        return { enabled: false };
      }
      case "inspect.select": {
        const ok = await executeInActive(buildSelectScript(payload.selector, Boolean(payload.additive)));
        return { ok: Boolean(ok) };
      }
      case "inspect.applyStyle": {
        await executeInActive(buildApplyStyleScript(payload.selector, payload.property, payload.value));
        const edit = store?.addEdit({ sessionId: currentSessionId, selector: payload.selector, property: payload.property, value: payload.value });
        emitToRenderer("edits:update", store?.listEdits(currentSessionId, 50) ?? []);
        return { ok: true, edit: edit ?? null };
      }
      case "inspect.reload": {
        const wc = getActiveWebContents();
        if (wc) wc.reload();
        return { ok: Boolean(wc) };
      }
      case "browser.getState":
        return activeBrowserState();
      case "browser.navigate":
        return navigateActive(payload.url);
      case "browser.back": {
        const result = moveActiveHistory("back");
        return { ...result, state: activeBrowserState() };
      }
      case "browser.forward": {
        const result = moveActiveHistory("forward");
        return { ...result, state: activeBrowserState() };
      }
      case "browser.reload": {
        const wc = getActiveWebContents();
        if (!wc) throw new Error("Aucun onglet de navigateur attaché");
        wc.reload();
        return { ok: true, state: activeBrowserState() };
      }
      case "browser.softRefresh":
        return softRefreshActive();
      case "browser.setViewport":
        return setActiveViewport(payload);
      case "browser.screenshot":
        return captureActiveViewportScreenshot();
      case "browser.evaluate":
        return evaluateInActive(payload.expression);
      case "browser.getDom":
        return getActiveDom(payload);
      case "browser.click":
        return clickActive(payload);
      case "browser.type":
        return typeActive(payload);
      case "browser.console": {
        const limit = Math.max(1, Math.min(Number(payload.limit) || 50, 300));
        const level = payload.level ? String(payload.level).toLowerCase() : null;
        const entries = level ? consoleBuffer.filter((entry) => String(entry.level).toLowerCase() === level) : consoleBuffer;
        const result = { ok: true, count: entries.length, entries: entries.slice(-limit).reverse(), clearable: true };
        if (payload.clear) consoleBuffer.length = 0;
        return result;
      }
      case "inspect.clear": {
        const ok = await executeInActive("(() => { window.__sourceBrowserInspector?.clear?.(); return true; })()");
        hub.latestSelection = null;
        hub.broadcast({ type: "event", event: "selection", payload: null });
        emitToRenderer("selection:update", null);
        return { ok: Boolean(ok) };
      }
      case "workspace.getInfo": {
        const root = settings.projectRoot;
        const framework = detectFramework(root);
        return {
          projectRoot: root,
          framework,
          defaultTestCommand:
            framework === "flutter" ? "flutter test" : framework === "django" ? "python manage.py test" : "npm test",
          skillsDir: skillsDirFor(root),
          agents: listAvailableAgents(),
          activeAgent: settings.agent,
          activeModel: settings.agentModels?.[settings.agent] ?? "",
          sessionId: currentSessionId,
          mcpPort: hub?.actualPort ?? null,
          runtime: {
            platform: process.platform,
            node: process.versions.node,
            electron: process.versions.electron,
            chrome: process.versions.chrome,
          },
          browser: activeBrowserState(),
        };
      }
      case "widget.bootstrap":
        return widgetStatePayload();
      case "widget.actions":
        return discoverProjectActions(settings.projectRoot);
      case "widget.describe": {
        const text = String(payload.text ?? "").trim();
        if (!text) throw new Error("Description du widget requise");
        const factory = getWidgetFactory();
        const result = factory.createFromDescription(text, { availableActions: discoverProjectActions(settings.projectRoot).actions });
        const folder = materializeWidgetWorkspace(result.instance);
        return { ...result, folder, state: widgetStatePayload() };
      }
      case "widget.instruction": {
        const factory = getWidgetFactory();
        const result = factory.applyInstruction(payload.instanceId, String(payload.text ?? ""));
        return { ...result, state: widgetStatePayload() };
      }
      case "widget.updateInstance": {
        const factory = getWidgetFactory();
        const result = factory.updateInstanceWithMode(payload.instanceId, payload.patch ?? {}, payload.mode ?? "instance", { variantName: payload.variantName ?? null });
        return { ...result, state: widgetStatePayload() };
      }
      case "widget.applyEffect": {
        const factory = getWidgetFactory();
        const instance = factory.applyEffect(payload.instanceId, payload.effect, { presetId: payload.presetId ?? null });
        return { instance, state: widgetStatePayload() };
      }
      case "widget.removeEffect": {
        const factory = getWidgetFactory();
        const instance = factory.removeEffect(payload.instanceId, payload.effectId);
        return { instance, state: widgetStatePayload() };
      }
      case "widget.savePreset": {
        const factory = getWidgetFactory();
        const preset = factory.saveEffectPreset({ name: payload.name, effect: payload.effect });
        return { preset, state: widgetStatePayload() };
      }
      case "widget.code":
        return getWidgetFactory().generateInstance(payload.instanceId, payload.target ?? "html", payload.options ?? {});
      case "widget.placements":
        return getWidgetFactory().listPlacements();
      case "widget.placement.preview": {
        const factory = getWidgetFactory();
        const targetSelection = payload.selection ?? hub?.latestSelection ?? null;
        if (!targetSelection) throw new Error("Sélectionnez une cible dans la page avant de prévisualiser le placement");
        const placement = factory.previewPlacement({
          instanceId: payload.instanceId,
          selection: targetSelection,
          position: payload.position ?? "after",
          scope: payload.scope ?? null,
          framework: payload.framework ?? "static",
        });
        let domPreview = { ok: false, error: "no-webview" };
        if (placement.status === "preview") {
          try {
            domPreview = await executeInActive(buildPreviewScript({
              html: placement.preview.html,
              css: placement.preview.css,
              js: placement.preview.js,
              selector: placement.target.selector,
              position: placement.requestedPosition,
              slot: placement.slot,
              instanceId: placement.instanceId,
            }));
          } catch (error) {
            domPreview = { ok: false, error: error instanceof Error ? error.message : String(error) };
          }
        }
        return { placement, domPreview, state: widgetStatePayload() };
      }
      case "widget.placement.commit": {
        const factory = getWidgetFactory();
        const result = factory.commitPlacement(payload.placementId);
        const reloaded = await reloadActiveAndWait();
        let verification = { presence: "unverified", checkedAt: new Date().toISOString(), reloaded };
        if (reloaded) {
          try {
            const count = result.placement.insertion?.insertedCount ?? 1;
            const check = await executeInActive(buildVerifyInsertedScript({
              instanceId: result.placement.instanceId,
              selector: result.placement.target.selector,
              position: result.placement.position,
              count,
            }));
            verification = {
              presence: check?.ok ? "present" : "not-found",
              count: check?.count ?? 0,
              expected: count,
              targetFound: Boolean(check?.targetFound),
              url: check?.url ?? null,
              reloaded: true,
              checkedAt: new Date().toISOString(),
            };
          } catch (error) {
            verification = { presence: "unverified", error: error instanceof Error ? error.message : String(error), reloaded: true, checkedAt: new Date().toISOString() };
          }
        }
        const placement = factory.setPlacementVerification(payload.placementId, verification);
        return { ...result, placement, verification, reloaded, state: widgetStatePayload() };
      }
      case "widget.placement.undo": {
        const factory = getWidgetFactory();
        const result = factory.undoPlacement(payload.placementId);
        let reloaded = false;
        let verification = result.placement.verification;
        if (result.placement.status === "undone" && result.removed) {
          reloaded = await reloadActiveAndWait();
          if (reloaded) {
            try {
              const check = await executeInActive(`(() => { const nodes = Array.from(document.querySelectorAll('[data-widget-instance="${String(result.placement.instanceId).replace(/"/g, "")}"]')); return { ok: nodes.length === 0, count: nodes.length, url: location.href }; })()`);
              verification = { presence: check?.ok ? "absent" : "still-present", count: check?.count ?? 0, reloaded: true, checkedAt: new Date().toISOString() };
            } catch (error) {
              verification = { presence: "unverified", error: error instanceof Error ? error.message : String(error), reloaded: true, checkedAt: new Date().toISOString() };
            }
          }
        }
        const placement = factory.setPlacementVerification(payload.placementId, verification);
        return { ...result, placement, verification, reloaded, state: widgetStatePayload() };
      }
      case "history.list":
        return {
          selections: store?.listSelections(currentSessionId, 20) ?? [],
          edits: store?.listEdits(currentSessionId, 50) ?? [],
          skillRuns: store?.listSkillRuns(currentSessionId, 20) ?? [],
        };
      case "design.search":
        return designCatalogPayload(payload);
      case "design.get":
        return designGetPayload(payload.id ?? payload.resourceId, { record: payload.record !== false });
      case "design.sources":
        return designSourcesPayload();
      case "design.favorite": {
        const id = String(payload.resourceId ?? payload.id ?? "").trim();
        if (!designLibrary.get(id)) throw new Error(`Ressource Design Library introuvable: ${id}`);
        if (!store) throw new Error("Stockage local indisponible");
        const result = store.toggleDesignFavorite(id);
        store.addDesignHistory({ resourceId: id, action: result.favorited ? "favorite" : "unfavorite" });
        return { ...result, favoriteIds: store.listDesignFavorites() };
      }
      case "design.collections":
        return {
          collections: store?.listDesignCollections() ?? [],
          favoriteIds: store?.listDesignFavorites() ?? [],
        };
      case "design.collection.create": {
        if (!store) throw new Error("Stockage local indisponible");
        const collection = store.createDesignCollection({ name: payload.name, description: payload.description });
        return { collection, collections: store.listDesignCollections() };
      }
      case "design.collection.add": {
        if (!store) throw new Error("Stockage local indisponible");
        if (!designLibrary.get(payload.resourceId)) throw new Error(`Ressource Design Library introuvable: ${payload.resourceId}`);
        const result = store.addDesignCollectionItem(payload.collectionId, payload.resourceId);
        return { ...result, collections: store.listDesignCollections() };
      }
      case "design.collection.remove": {
        if (!store) throw new Error("Stockage local indisponible");
        const result = store.removeDesignCollectionItem(payload.collectionId, payload.resourceId);
        return { ...result, collections: store.listDesignCollections() };
      }
      case "design.prompt": {
        const ids = Array.isArray(payload.resourceIds) ? payload.resourceIds : [payload.resourceIds].filter(Boolean);
        const resources = ids.map((id) => designLibrary.get(id)?.resource).filter(Boolean);
        if (!resources.length) throw new Error("Sélectionnez au moins une maquette ou référence");
        const prompt = designLibrary.buildPrompt(resources, { instruction: payload.instruction ?? "" });
        store?.addDesignHistory({ action: "prompt", resourceId: resources[0].id, metadata: { ids: resources.map((entry) => entry.id), count: resources.length } });
        return { prompt, count: resources.length, ids: resources.map((entry) => entry.id) };
      }
      case "design.history":
        return {
          history: store?.listDesignHistory(payload.limit ?? 30) ?? [],
          imports: store?.listDesignImports(payload.limit ?? 20) ?? [],
        };
      case "design.import":
        return designImportPayload(payload.resourceId ?? payload.id);
      default:
        throw new Error(`Action inconnue: ${action}`);
    }
  });
  return hub.start().catch((error) => {
    console.warn("Hub MCP non démarré:", error.message);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1500,
    height: 950,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#0b1220",
    title: "Source Browser",
    frame: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  loadSettings();
  try {
    store = createStore(path.join(app.getPath("userData"), "source-browser.db"));
    const session = store.createSession({ title: path.basename(settings.projectRoot) || "Session", url: "", projectRoot: settings.projectRoot, tabId: 'tab-1' });
    currentSessionId = session.id;
  } catch (error) {
    console.warn("SQLite indisponible:", error.message);
  }
  registerIpc();
  await setupHub();
  createWindow();
  startProjectWatcher(settings.projectRoot);
  appReady = true;
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", async () => {
  stopProjectWatcher();
  try {
    store?.close();
  } catch {
    // ignore
  }
  try {
    await hub?.close();
  } catch {
    // ignore
  }
});
