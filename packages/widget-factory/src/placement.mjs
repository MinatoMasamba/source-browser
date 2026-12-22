import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const HTML_EXTENSIONS = new Set([".html", ".htm", ".jinja", ".jinja2", ".twig", ".tpl", ".django"]);
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const NO_CHILD_TAGS = new Set(["input", "textarea", "select", "img", "br", "hr", "button", "a", "option"]);

export function hashText(value) {
  return crypto.createHash("sha256").update(String(value ?? "")).digest("hex");
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function selectionContext(selection) {
  if (!selection) return null;
  return selection.context ?? selection.primary ?? selection;
}

function sourceCandidate(selection, context) {
  const direct = selection?.probableSource ?? context?.probableSource;
  const candidates = direct?.candidates ?? [];
  return candidates[0] ?? null;
}

export function allowedPositions(context, model) {
  const tag = String(context?.tag ?? "").toLowerCase();
  const positions = [
    { id: "before", label: "Avant la cible", placement: "beforebegin" },
    { id: "after", label: "Après la cible", placement: "afterend" },
  ];
  if (!NO_CHILD_TAGS.has(tag) && !VOID_TAGS.has(tag)) {
    positions.push(
      { id: "inside-start", label: "À l'intérieur, au début", placement: "afterbegin" },
      { id: "inside-end", label: "À l'intérieur, à la fin", placement: "beforeend" },
    );
    for (const slot of model?.definition?.slots ?? []) {
      positions.push({ id: `slot:${slot.id}`, label: `Emplacement « ${slot.label} »`, placement: "beforeend", slot: slot.id });
    }
  }
  return positions;
}

export function targetPath(context) {
  const ancestors = Array.isArray(context?.ancestors) ? [...context.ancestors].reverse() : [];
  const chain = ancestors.map((entry) => ({
    tag: entry.tag,
    selector: entry.selector,
    id: entry.id ?? null,
    className: entry.className ?? null,
  }));
  chain.push({ tag: context?.tag ?? "", selector: context?.selector ?? "", id: context?.id ?? null, className: context?.className ?? null });
  return chain;
}

export function analyzeTarget(selection, model, { projectRoot = "", all = false } = {}) {
  const context = selectionContext(selection);
  if (!context?.selector) throw new Error("Aucune cible sélectionnée");
  const source = sourceCandidate(selection, context);
  const repeatRaw = context.repeat ?? null;
  const repeat = repeatRaw
    ? {
        count: Number(repeatRaw.count ?? 1),
        totalSiblings: Number(repeatRaw.totalSiblings ?? 0),
        stableKey: repeatRaw.stableKey ?? null,
        stable: Boolean(repeatRaw.stable ?? repeatRaw.stableKey),
        ambiguous: Number(repeatRaw.count ?? 1) > 1 && !repeatRaw.stableKey,
      }
    : { count: 1, totalSiblings: 0, stableKey: null, stable: false, ambiguous: false };
  const warnings = [];
  if (repeat.count > 1) {
    warnings.push(`${repeat.count} éléments semblables pourraient être modifiés. Choisissez « Cette cible uniquement » (clé stable requise) ou « Toutes les cibles de ce modèle ».`);
  }
  if (repeat.ambiguous) warnings.push("Cible répétée sans clé stable : le placement reste en prévisualisation jusqu'à une sélection plus précise.");
  const sourceInfo = source
    ? {
        file: source.file ?? null,
        absoluteFile: source.absoluteFile ?? null,
        line: source.line ?? null,
        confidence: source.confidence ?? null,
        framework: source.framework ?? null,
        locator: source.locator ?? null,
      }
    : null;
  let resolved = null;
  if (sourceInfo?.file && projectRoot) {
    try {
      resolved = resolveSourceTarget(projectRoot, context, sourceInfo, { all });
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : String(error));
    }
  } else if (!sourceInfo?.file) {
    warnings.push("Référence source inconnue : le placement restera en prévisualisation jusqu'à identification de la source.");
  }
  return {
    selector: context.selector,
    tag: context.tag ?? "",
    text: context.text ?? "",
    id: context.id ?? null,
    className: context.className ?? null,
    url: context.url ?? null,
    title: context.title ?? null,
    dimensions: context.dimensions ?? null,
    parent: context.parent ?? null,
    ancestors: context.ancestors ?? [],
    path: targetPath(context),
    source: sourceInfo,
    resolved,
    repeat,
    allowedPositions: allowedPositions(context, model),
    warnings,
    screenshotPath: selection?.screenshotPath ?? context.screenshotPath ?? null,
  };
}

export function findOpeningTags(content, tag) {
  const lower = tag.toLowerCase();
  const regex = new RegExp(`<${escapeRegExp(tag)}\\b[^>]*>`, "gi");
  const results = [];
  let match;
  while ((match = regex.exec(content))) {
    const openStart = match.index;
    const openEnd = openStart + match[0].length;
    const line = content.slice(0, openStart).split(/\r?\n/).length;
    let closeStart = openEnd;
    let closeEnd = openEnd;
    const selfClosing = /\/\s*>$/.test(match[0]) || VOID_TAGS.has(lower);
    if (!selfClosing) {
      const tagRegex = new RegExp(`<(/?)${escapeRegExp(tag)}\\b[^>]*>`, "gi");
      tagRegex.lastIndex = openEnd;
      let depth = 1;
      let inner;
      while ((inner = tagRegex.exec(content))) {
        const isClose = inner[1] === "/";
        const isSelf = /\/\s*>$/.test(inner[0]) || VOID_TAGS.has(lower);
        if (isClose) depth -= 1;
        else if (!isSelf) depth += 1;
        if (depth === 0) {
          closeStart = inner.index;
          closeEnd = inner.index + inner[0].length;
          break;
        }
      }
    }
    results.push({
      openStart,
      openEnd,
      closeStart,
      closeEnd,
      line,
      openTag: match[0],
      snippet: content.slice(openStart, closeEnd),
    });
  }
  return results;
}

function signatureScore(snippet, openTag, context) {
  let score = 0;
  const id = context.id || null;
  if (id) {
    const match = openTag.match(/\bid\s*=\s*["']([^"']+)["']/i);
    if (match?.[1] === id) score += 10;
    else return -1;
  }
  const attributes = context.attributes ?? {};
  for (const key of ["data-testid", "data-action", "data-key", "data-id", "name", "aria-label"]) {
    if (attributes[key]) {
      const attrMatch = openTag.match(new RegExp(`\\b${escapeRegExp(key)}\\s*=\\s*["']([^"']+)["']`, "i"));
      if (attrMatch?.[1] === attributes[key]) score += 6;
    }
  }
  const classes = String(context.className ?? "").split(/\s+/).filter((item) => item.length >= 2 && !/[:[\]()]/.test(item));
  const classAttr = openTag.match(/\bclass\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
  const classTokens = new Set(classAttr.split(/\s+/).filter(Boolean));
  for (const cls of classes) if (classTokens.has(cls)) score += 3;
  if (classes.length && score === 0) return -1;
  const text = normalize(context.text ?? "");
  if (text && text.length >= 2 && normalize(snippet).includes(text.slice(0, 80))) score += 4;
  else if (text && text.length >= 2) score -= 2;
  if (!classes.length && !id && !text) score -= 1;
  return score;
}

export function locateTargetInContent(content, context, { candidateLine = null, tag = null, all = false } = {}) {
  const targetTag = tag || context.tag;
  if (!targetTag) return [];
  const candidates = findOpeningTags(content, targetTag).map((entry) => ({
    ...entry,
    score: signatureScore(entry.snippet, entry.openTag, context),
  })).filter((entry) => entry.score >= 0);
  if (!candidates.length) return [];
  candidates.sort((a, b) => {
    const scoreDiff = b.score - a.score;
    if (scoreDiff) return scoreDiff;
    if (candidateLine) return Math.abs(a.line - candidateLine) - Math.abs(b.line - candidateLine);
    return a.line - b.line;
  });
  const bestScore = candidates[0].score;
  const best = candidates.filter((entry) => entry.score === bestScore);
  if (all) {
    const id = context.id || null;
    const classes = String(context.className ?? "").split(/\s+/).filter((item) => item.length >= 2 && !/[:[\]()]/.test(item));
    const classMatched = candidates.filter((entry) => {
      if (id) return new RegExp(`\\bid\\s*=\\s*["']${escapeRegExp(id)}["']`, "i").test(entry.openTag);
      if (classes.length) {
        const attr = entry.openTag.match(/\bclass\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
        const tokens = new Set(attr.split(/\s+/).filter(Boolean));
        return classes.every((cls) => tokens.has(cls));
      }
      return entry.score > 0;
    });
    return classMatched.length ? classMatched : candidates;
  }
  const chosen = best[0];
  return [{
    ...chosen,
    ambiguous: best.length > 1,
    count: best.length,
    matches: best.length,
  }];
}

export function resolveSourceTarget(projectRoot, context, sourceInfo, { all = false } = {}) {
  if (!sourceInfo?.file) throw new Error("Référence source inconnue");
  const absolute = path.resolve(projectRoot, sourceInfo.file);
  const root = path.resolve(projectRoot);
  if (!absolute.startsWith(`${root}${path.sep}`) && absolute !== root) throw new Error("Fichier source hors du projet");
  if (!fs.existsSync(absolute)) throw new Error(`Fichier source introuvable: ${sourceInfo.file}`);
  const extension = path.extname(absolute).toLowerCase();
  const framework = String(sourceInfo.framework ?? "").toLowerCase();
  if (!HTML_EXTENSIONS.has(extension) && !["static", "django"].includes(framework)) {
    return {
      supported: false,
      file: sourceInfo.file,
      absoluteFile: absolute,
      reason: `Intégration durable automatique non disponible pour ${extension || framework || "cette cible"} (adaptateur ${framework || "inconnu"}).`,
    };
  }
  if (!HTML_EXTENSIONS.has(extension)) {
    return {
      supported: false,
      file: sourceInfo.file,
      absoluteFile: absolute,
      reason: `Intégration durable automatique limitée aux sources HTML et templates (${extension}).`,
    };
  }
  const content = fs.readFileSync(absolute, "utf8");
  const matches = locateTargetInContent(content, context, { candidateLine: sourceInfo.line, all });
  if (!matches.length) throw new Error(`Cible introuvable dans ${sourceInfo.file} : relancez la sélection.`);
  if (!all && matches[0].ambiguous) {
    throw new Error(`Cible ambiguë dans ${sourceInfo.file} (${matches[0].count} correspondances) : affinez la sélection.`);
  }
  const chosen = all ? matches : [matches[0]];
  const primary = chosen[0];
  const fingerprint = hashText(normalize(primary.snippet));
  const locator = {
    file: sourceInfo.file,
    absoluteFile: absolute,
    tag: context.tag,
    selector: context.selector,
    line: primary.line,
    fingerprint,
    matchCount: chosen.length,
    matches: chosen.map((entry) => ({ line: entry.line, fingerprint: hashText(normalize(entry.snippet)) })),
    supported: true,
  };
  return {
    supported: true,
    file: sourceInfo.file,
    absoluteFile: absolute,
    line: primary.line,
    fingerprint,
    matchCount: chosen.length,
    locator,
  };
}

export function buildPreviewScript({ html, css, js, selector, position, slot = null, instanceId }) {
  const placementMap = { before: "beforebegin", after: "afterend", "inside-start": "afterbegin", "inside-end": "beforeend" };
  const where = slot ? "beforeend" : placementMap[position] ?? "beforeend";
  return `(() => {
  const selector = ${JSON.stringify(selector)};
  const position = ${JSON.stringify(where)};
  const instanceId = ${JSON.stringify(instanceId)};
  const html = ${JSON.stringify(html)};
  const css = ${JSON.stringify(css)};
  const js = ${JSON.stringify(js ?? "")};
  document.querySelectorAll('[data-widget-factory-preview="true"]').forEach((node) => node.remove());
  document.querySelectorAll('style[data-widget-factory-preview-style="true"]').forEach((node) => node.remove());
  const target = document.querySelector(selector);
  if (!target) return { ok: false, error: 'target-not-found', selector };
  const style = document.createElement('style');
  style.setAttribute('data-widget-factory-preview-style', 'true');
  style.setAttribute('data-source-browser-ui', 'true');
  style.textContent = css;
  document.head.appendChild(style);
  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-widget-factory-preview', 'true');
  wrapper.setAttribute('data-widget-factory-instance', instanceId);
  wrapper.setAttribute('data-widget-factory-position', ${JSON.stringify(position)});
  wrapper.style.cssText = 'display:block;outline:2px dashed #2563eb;outline-offset:3px;border-radius:6px;position:relative;';
  wrapper.innerHTML = html;
  if (position === 'beforebegin') target.insertAdjacentElement('beforebegin', wrapper);
  else if (position === 'afterend') target.insertAdjacentElement('afterend', wrapper);
  else if (position === 'afterbegin') target.insertAdjacentElement('afterbegin', wrapper);
  else target.insertAdjacentElement('beforeend', wrapper);
  if (js) {
    try {
      const script = document.createElement('script');
      script.setAttribute('data-widget-factory-preview-script', 'true');
      script.setAttribute('data-source-browser-ui', 'true');
      script.textContent = js;
      document.body.appendChild(script);
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) };
    }
  }
  const rect = wrapper.getBoundingClientRect();
  return { ok: true, selector, position, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, preview: wrapper.outerHTML.slice(0, 2000) };
})()`;
}

export function buildRemovePreviewScript() {
  return `(() => {
  document.querySelectorAll('[data-widget-factory-preview="true"], style[data-widget-factory-preview-style="true"], script[data-widget-factory-preview-script="true"]').forEach((node) => node.remove());
  return { ok: true };
})()`;
}

export function buildVerifyInsertedScript({ instanceId, selector, position, count = 1 }) {
  return `(() => {
  const nodes = Array.from(document.querySelectorAll('[data-widget-instance="${String(instanceId).replace(/"/g, "")}"]'));
  const target = document.querySelector(${JSON.stringify(selector)});
  return { ok: nodes.length >= ${count}, count: nodes.length, targetFound: Boolean(target), url: location.href };
})()`;
}

function indentFor(content, offset) {
  const lineStart = content.lastIndexOf("\n", offset - 1) + 1;
  const prefix = content.slice(lineStart, offset);
  const indent = prefix.match(/^[ \t]*/)?.[0] ?? "";
  return indent;
}

function indentBlock(block, indent) {
  return block.split("\n").map((line) => (line ? `${indent}${line}` : line)).join("\n");
}

function markerFor(id, kind) {
  return kind === "start" ? `<!-- widget-factory:start ${id} -->` : `<!-- widget-factory:end ${id} -->`;
}

function normalizeBlockText(text) {
  const lines = String(text ?? "").split(/\r?\n/);
  const indents = lines.filter((line) => line.trim()).map((line) => line.match(/^[ \t]*/)?.[0] ?? "");
  const common = indents.length ? indents.reduce((a, b) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
    return a.slice(0, i);
  }) : "";
  return lines.map((line) => (line.startsWith(common) ? line.slice(common.length) : line).replace(/\s+$/, "")).join("\n");
}

export function placementBlock(placementId, generatedBlock) {
  return `${markerFor(placementId, "start")}\n${generatedBlock}\n${markerFor(placementId, "end")}`;
}

export function applyPlacementInsertion({ projectRoot, placement, generatedBlock }) {
  const source = placement.source ?? {};
  if (!source.file || !source.fingerprint) throw new Error("Référence source non résolue : impossible d'écrire dans le projet");
  if (!source.supported) throw new Error(source.reason ?? "Intégration durable indisponible pour cette cible");
  const absolute = path.resolve(projectRoot, source.file);
  const root = path.resolve(projectRoot);
  if (!absolute.startsWith(`${root}${path.sep}`)) throw new Error("Fichier source hors du projet");
  if (!fs.existsSync(absolute)) throw new Error(`Fichier source introuvable: ${source.file}`);
  let content = fs.readFileSync(absolute, "utf8");
  if (content.includes(markerFor(placement.id, "start"))) {
    return { ok: true, alreadyApplied: true, file: source.file, placementId: placement.id, blockHash: hashText(normalizeBlockText(placementBlock(placement.id, generatedBlock))) };
  }
  const target = placement.target ?? {};
  const context = target.context ?? target;
  const scope = placement.scope ?? "single";
  const all = scope === "all";
  const resolved = resolveSourceTarget(projectRoot, context, source, { all });
  if (!resolved.supported) throw new Error(resolved.reason ?? "Cible non supportée");
  if (!all) {
    if (resolved.fingerprint !== source.fingerprint) throw new Error("La cible a changé depuis la prévisualisation : relancez la sélection.");
  }
  const matches = all ? resolved.locator.matches : [resolved.locator.matches[0]];
  if (all && source.fingerprint) {
    const expected = source.matchFingerprints ?? null;
    if (expected && JSON.stringify(expected) !== JSON.stringify(matches.map((entry) => entry.fingerprint))) {
      throw new Error("Les cibles répétées ont changé depuis la prévisualisation : relancez la sélection.");
    }
  }
  const position = placement.position ?? "after";
  const snippet = placementBlock(placement.id, generatedBlock);
  const lineMatches = findOpeningTags(content, context.tag);
  const chosen = lineMatches.filter((entry) => matches.some((match) => match.line === entry.line));
  if (!chosen.length) throw new Error("Cible introuvable au moment de l'insertion : relancez la sélection.");
  const insertions = chosen.map((entry) => {
    let offset;
    if (position === "before") offset = entry.openStart;
    else if (position === "after") offset = entry.closeEnd;
    else if (position === "inside-start") offset = entry.openEnd;
    else offset = entry.closeStart;
    const indent = indentFor(content, offset);
    return { offset, text: indentBlock(snippet, indent) };
  }).sort((a, b) => b.offset - a.offset);
  for (const insertion of insertions) {
    content = content.slice(0, insertion.offset) + (position === "before" || position === "after" ? "\n" : "\n") + insertion.text + "\n" + content.slice(insertion.offset);
  }
  const temp = `${absolute}.widget-factory-${process.pid}.tmp`;
  const mode = fs.statSync(absolute).mode;
  fs.writeFileSync(temp, content, { encoding: "utf8", mode });
  fs.renameSync(temp, absolute);
  return {
    ok: true,
    alreadyApplied: false,
    file: source.file,
    placementId: placement.id,
    blockHash: hashText(normalizeBlockText(placementBlock(placement.id, generatedBlock))),
    insertedCount: insertions.length,
    bytesBefore: Buffer.byteLength(fs.readFileSync(absolute, "utf8"), "utf8"),
  };
}

export function undoPlacementInsertion({ projectRoot, placement }) {
  const file = placement.insertion?.file ?? placement.source?.file;
  if (!file) return { ok: true, removed: false, reason: "no-source-file" };
  const absolute = path.resolve(projectRoot, file);
  const root = path.resolve(projectRoot);
  if (!absolute.startsWith(`${root}${path.sep}`)) throw new Error("Fichier source hors du projet");
  if (!fs.existsSync(absolute)) throw new Error(`Fichier source introuvable: ${file}`);
  let content = fs.readFileSync(absolute, "utf8");
  const startMarker = markerFor(placement.id, "start");
  const endMarker = markerFor(placement.id, "end");
  let removedCount = 0;
  while (true) {
    const start = content.indexOf(startMarker);
    if (start === -1) break;
    const end = content.indexOf(endMarker, start);
    if (end === -1) throw new Error("Bloc d'insertion incomplet : annulation manuelle requise");
    const blockEnd = end + endMarker.length;
    const prevNewline = content.lastIndexOf("\n", start - 1);
    const lineStart = prevNewline + 1;
    const leading = content.slice(lineStart, start);
    const blockStart = leading.trim() === "" ? lineStart : start;
    const block = content.slice(blockStart, blockEnd);
    const currentHash = hashText(normalizeBlockText(block));
    if (placement.insertion?.blockHash && currentHash !== placement.insertion.blockHash) {
      throw new Error("Le bloc inséré a été modifié depuis le placement : annulation automatique refusée pour préserver vos changements.");
    }
    const before = content.slice(0, blockStart).replace(/\r?\n$/, "");
    const after = content.slice(blockEnd).replace(/^\r?\n/, "");
    content = `${before}${after}`;
    removedCount += 1;
  }
  if (!removedCount) return { ok: true, removed: false, alreadyRemoved: true, file };
  const temp = `${absolute}.widget-factory-${process.pid}.tmp`;
  const mode = fs.statSync(absolute).mode;
  fs.writeFileSync(temp, content, { encoding: "utf8", mode });
  fs.renameSync(temp, absolute);
  return { ok: true, removed: true, removedCount, file };
}
