import fs from "node:fs";
import path from "node:path";

const IGNORED_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "out", "release", ".venv", "venv", "__pycache__",
  ".next", ".nuxt", "coverage", ".dart_tool", ".idea", ".vscode", "android/build", "ios/Pods",
  "artifacts", ".source-browser", ".sessions", "vendor",
]);

const EXTENSIONS_BY_FRAMEWORK = {
  django: [".html", ".py", ".txt", ".xml"],
  react: [".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".css", ".scss"],
  flutter: [".dart", ".yaml"],
  static: [".html", ".htm", ".css", ".scss", ".js", ".ts"],
};

const MAX_FILE_BYTES = 512 * 1024;

export function detectFramework(projectRoot) {
  if (!projectRoot || !fs.existsSync(projectRoot)) return "unknown";
  if (fs.existsSync(path.join(projectRoot, "pubspec.yaml")) && fs.existsSync(path.join(projectRoot, "lib"))) {
    return "flutter";
  }
  if (fs.existsSync(path.join(projectRoot, "manage.py"))) return "django";
  const packageJsonPath = path.join(projectRoot, "package.json");
  if (fs.existsSync(packageJsonPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
      const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
      if (deps.react || deps.next || deps.vue || deps.svelte || deps["@angular/core"]) return "react";
    } catch {
      // ignore malformed package.json
    }
  }
  if (fs.existsSync(path.join(projectRoot, "index.html"))) return "static";
  return "unknown";
}

function isIgnored(relativePath) {
  const segments = relativePath.split(path.sep);
  if (segments.some((segment) => IGNORED_DIRS.has(segment))) return true;
  if (relativePath.includes(`${path.sep}android${path.sep}build${path.sep}`)) return true;
  return false;
}

export function listProjectFiles(projectRoot, { extensions, maxFiles = 5000 } = {}) {
  const results = [];
  if (!projectRoot || !fs.existsSync(projectRoot)) return results;
  const stack = [projectRoot];
  while (stack.length && results.length < maxFiles) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      const relative = path.relative(projectRoot, full);
      if (isIgnored(relative)) continue;
      if (entry.isDirectory()) {
        if (entry.name === "build" && relative.startsWith("android")) continue;
        stack.push(full);
      } else if (entry.isFile()) {
        if (extensions && !extensions.includes(path.extname(entry.name).toLowerCase())) continue;
        results.push(full);
        if (results.length >= maxFiles) break;
      }
    }
  }
  return results.sort();
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitClasses(className) {
  if (!className) return [];
  if (Array.isArray(className)) return className.filter(Boolean);
  return String(className)
    .split(/\s+/)
    .map((item) => item.trim())
    .filter((item) => item && item.length >= 2 && !/[:[\]()]/.test(item));
}

export function extractSignals(context = {}) {
  const element = context.primary ?? context;
  const classes = splitClasses(element.className);
  const id = element.id || "";
  const text = String(element.text ?? "").trim();
  const attributes = element.attributes ?? {};
  const dataValues = Object.entries(attributes)
    .filter(([key]) => key.startsWith("data-") || ["name", "aria-label", "placeholder", "for", "href", "type"].includes(key))
    .map(([, value]) => String(value))
    .filter((value) => value && value.length >= 2 && value.length <= 200);
  const words = text
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}_-]/gu, ""))
    .filter((word) => word.length >= 4)
    .slice(0, 12);
  const routeSegments = [];
  try {
    if (element.url) {
      const url = new URL(element.url);
      routeSegments.push(...url.pathname.split("/").filter((segment) => segment.length >= 3 && !/^\d+$/.test(segment)));
    }
  } catch {
    // ignore invalid URL
  }
  return {
    tag: element.tag || "",
    id,
    classes,
    text: text.slice(0, 300),
    words,
    dataValues,
    routeSegments,
  };
}

function findLineNumber(content, needle) {
  if (!needle) return null;
  const index = normalize(content).indexOf(normalize(needle));
  if (index === -1) return null;
  return content.slice(0, index).split(/\r?\n/).length;
}

function excerptAround(content, line, radius = 3) {
  if (!line) return content.split(/\r?\n/).slice(0, 6).join("\n");
  const lines = content.split(/\r?\n/);
  const start = Math.max(0, line - 1 - radius);
  const end = Math.min(lines.length, line - 1 + radius + 1);
  return lines.slice(start, end).join("\n");
}

function scoreFile(content, signals, framework, relativePath) {
  const normalizedContent = normalize(content);
  const reasons = [];
  let score = 0;
  let firstMatchLine = null;

  const record = (weight, reason, needle) => {
    score += weight;
    reasons.push(reason);
    if (!firstMatchLine) firstMatchLine = findLineNumber(content, needle);
  };

  for (const cls of signals.classes.slice(0, 8)) {
    if (normalizedContent.includes(normalize(cls))) {
      record(4, `classe: ${cls}`, cls);
    }
  }
  if (signals.id && normalizedContent.includes(`id="${normalize(signals.id)}"`)) {
    record(5, `id: ${signals.id}`, `id="${signals.id}"`);
  } else if (signals.id && normalizedContent.includes(normalize(signals.id))) {
    record(2.5, `id (partiel): ${signals.id}`, signals.id);
  }
  if (signals.text) {
    const phrase = signals.text.length <= 120 ? signals.text : signals.text.slice(0, 120);
    if (normalizedContent.includes(normalize(phrase))) {
      record(6, `texte: ${phrase.slice(0, 40)}`, phrase);
    }
  }
  let wordHits = 0;
  for (const word of signals.words) {
    if (normalizedContent.includes(normalize(word))) wordHits += 1;
  }
  if (wordHits) record(Math.min(wordHits * 1.1, 4.4), `${wordHits} mots du texte`, signals.words[0]);
  for (const value of signals.dataValues.slice(0, 6)) {
    if (normalizedContent.includes(normalize(value))) {
      record(2, `attribut/valeur: ${value.slice(0, 40)}`, value);
    }
  }
  for (const segment of signals.routeSegments) {
    if (normalize(relativePath).includes(normalize(segment))) {
      record(1.2, `segment de route: ${segment}`, segment);
    }
  }
  if (framework === "flutter" && relativePath.endsWith(".dart") && signals.tag) {
    const widgetName = signals.tag.replace(/(^|-)([a-z])/g, (_, __, ch) => ch.toUpperCase());
    if (content.includes(widgetName)) record(1.5, `widget probable: ${widgetName}`, widgetName);
  }
  if (signals.tag && normalizedContent.includes(`<${normalize(signals.tag)}`)) {
    score += 0.3;
  }
  const frameworkMatch = scoreFileByFrameworkExtension(relativePath, framework);
  score += frameworkMatch.bonus;
  if (frameworkMatch.reason) reasons.push(frameworkMatch.reason);

  return { rawScore: score, reasons, firstMatchLine };
}

function scoreFileByFrameworkExtension(relativePath, framework) {
  const lower = relativePath.split(path.sep).join("/").toLowerCase();
  if (framework === "django") {
    if (lower.includes("/templates/") || lower.startsWith("templates/")) return { bonus: 3, reason: "template Django" };
    if (lower.endsWith(".py")) return { bonus: 0.5, reason: "fichier Python" };
  }
  if (framework === "react") {
    if (/\/(components|pages|views|app|src)\//.test(`/${lower}`)) return { bonus: 1, reason: "dossier source front" };
    if (lower.endsWith(".css") || lower.endsWith(".scss")) return { bonus: -0.5, reason: "feuille de style" };
  }
  if (framework === "flutter") {
    if (lower.startsWith("lib/") && lower.endsWith(".dart")) return { bonus: 2, reason: "source Flutter" };
  }
  return { bonus: 0, reason: null };
}

export function mapElementToSources(context, projectRoot, options = {}) {
  const framework = options.framework && options.framework !== "auto"
    ? options.framework
    : detectFramework(projectRoot);
  if (!projectRoot || !fs.existsSync(projectRoot)) {
    return { framework, projectRoot, candidates: [], confidence: "none", notes: ["Racine de projet introuvable"] };
  }
  const signals = extractSignals(context);
  if (!signals.classes.length && !signals.id && !signals.text && !signals.dataValues.length) {
    return { framework, projectRoot, candidates: [], confidence: "none", notes: ["Contexte insuffisant pour identifier un fichier"] };
  }
  const extensions = options.extensions ?? EXTENSIONS_BY_FRAMEWORK[framework] ?? EXTENSIONS_BY_FRAMEWORK.static;
  const files = listProjectFiles(projectRoot, { extensions });
  const candidates = [];
  for (const file of files) {
    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      continue;
    }
    if (stat.size > MAX_FILE_BYTES) continue;
    let content;
    try {
      content = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const { rawScore, reasons, firstMatchLine } = scoreFile(content, signals, framework, path.relative(projectRoot, file));
    if (rawScore <= 0) continue;
    const normalizedScore = Math.min(1, Math.round((rawScore / 12) * 100) / 100);
    candidates.push({
      file: path.relative(projectRoot, file).split(path.sep).join("/"),
      lines: firstMatchLine ? [Math.max(1, firstMatchLine - 1), firstMatchLine + 1] : null,
      line: firstMatchLine,
      score: normalizedScore,
      reasons: reasons.slice(0, 6),
      excerpt: excerptAround(content, firstMatchLine, 2),
    });
  }
  candidates.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));
  const top = candidates.slice(0, options.limit ?? 5);
  const confidence = !top.length || top[0].score < 0.25 ? "low" : top[0].score >= 0.6 ? "high" : "medium";
  return {
    framework,
    projectRoot,
    candidates: top,
    confidence,
    notes: files.length === 0 ? ["Aucun fichier source correspondant aux extensions du framework"] : [],
  };
}
