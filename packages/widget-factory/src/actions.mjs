import fs from "node:fs";
import path from "node:path";
import { detectFramework, listProjectFiles } from "../../source-mapper/src/index.mjs";

const ACTION_PATTERN = /\b(?:function\s+([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(|([A-Za-z_$][\w$]*)\s*[:=]\s*(?:async\s*)?\([^)]*\)\s*=>)/g;

function isActionName(name) {
  return /^(on[A-Z]|handle|submit|save|validate|send|pay|cancel|reset|open|close|toggle|login|logout|delete|remove|update|create|checkout|confirm|contact|search|filter)/i.test(name);
}

export function discoverProjectActions(projectRoot, { framework = "auto", limit = 40 } = {}) {
  if (!projectRoot || !fs.existsSync(projectRoot)) {
    return { framework: "unknown", actions: [], targets: [] };
  }
  const detected = framework && framework !== "auto" ? framework : detectFramework(projectRoot);
  const extensions = detected === "flutter"
    ? [".dart"]
    : detected === "django"
      ? [".html", ".py", ".js", ".ts"]
      : [".html", ".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte"];
  const files = listProjectFiles(projectRoot, { extensions, maxFiles: 120 });
  const actions = [];
  const seen = new Set();
  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const relative = path.relative(projectRoot, file).split(path.sep).join("/");
    const lines = content.split(/\r?\n/);
    if (detected === "flutter") {
      lines.forEach((line, index) => {
        const match = line.match(/\b(?:Future<[^>]+>|void|bool)\s+([A-Za-z_$][\w$]*)\s*\(/);
        if (match && isActionName(match[1]) && !seen.has(match[1])) {
          seen.add(match[1]);
          actions.push({ name: match[1], label: match[1], file: relative, line: index + 1, framework: detected });
        }
      });
    } else {
      lines.forEach((line, index) => {
        if (detected === "django" || file.endsWith(".html")) {
          const formAction = line.match(/<form[^>]*\baction\s*=\s*["']([^"']+)["']/i);
          if (formAction && !seen.has(`form:${formAction[1]}`)) {
            seen.add(`form:${formAction[1]}`);
            actions.push({ name: formAction[1], label: `Formulaire ${formAction[1]}`, file: relative, line: index + 1, framework: detected, kind: "form-action" });
          }
          const urlTag = line.match(/\{%\s*url\s+['"]([^'"]+)['"]/);
          if (urlTag && !seen.has(`url:${urlTag[1]}`)) {
            seen.add(`url:${urlTag[1]}`);
            actions.push({ name: urlTag[1], label: `Route ${urlTag[1]}`, file: relative, line: index + 1, framework: detected, kind: "url" });
          }
        }
        if (/\.(?:js|jsx|ts|tsx|vue|svelte)$/.test(file)) {
          let match;
          const regex = new RegExp(ACTION_PATTERN.source, "g");
          while ((match = regex.exec(line))) {
            const name = match[1] || match[2] || match[3];
            if (name && isActionName(name) && !seen.has(name)) {
              seen.add(name);
              actions.push({ name, label: name, file: relative, line: index + 1, framework: detected });
            }
          }
        }
      });
    }
    if (actions.length >= limit) break;
  }
  return { framework: detected, actions: actions.slice(0, limit), targets: [detected] };
}
