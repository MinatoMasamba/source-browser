import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const INSPECTOR_SCRIPT = fs.readFileSync(path.join(here, "inject.js"), "utf8");
export const EVENT_MARKER = "__SB_EVENT__";

export function parseInspectorEvent(message) {
  if (typeof message !== "string") return null;
  const index = message.indexOf(EVENT_MARKER);
  if (index === -1) return null;
  try {
    return JSON.parse(message.slice(index + EVENT_MARKER.length));
  } catch {
    return null;
  }
}

export function buildEnableScript() {
  return `(() => { ${INSPECTOR_SCRIPT} window.__sourceBrowserInspector?.enable?.(); return Boolean(window.__sourceBrowserInspector); })()`;
}

export function buildDisableScript() {
  return `(() => { window.__sourceBrowserInspector?.disable?.(); return true; })()`;
}

export function buildSelectScript(selector, additive = false) {
  return `(() => window.__sourceBrowserInspector?.selectBySelector(${JSON.stringify(selector)}, ${additive}) ?? false)()`;
}

export function buildApplyStyleScript(selector, property, value) {
  return `(() => window.__sourceBrowserInspector?.applyStyle(${JSON.stringify(selector)}, ${JSON.stringify(property)}, ${JSON.stringify(value)}) ?? false)()`;
}

export function buildExtractAtScript(x, y) {
  return `(() => window.__sourceBrowserInspector?.extractAt(${Number(x)}, ${Number(y)}) ?? null)()`;
}

export function buildSoftRefreshScript() {
  return `(async () => {
  if (!/^https?:$/.test(location.protocol)) return { ok: false, error: "schema-non-supporte" };
  if (window.__sbSoftRefreshBusy) return { ok: false, busy: true };
  window.__sbSoftRefreshBusy = true;
  let changes = 0;
  try {
    const response = await fetch(location.href, {
      cache: "no-store",
      credentials: "same-origin",
      headers: { "X-Source-Browser-Refresh": "1" },
    });
    if (!response.ok) return { ok: false, error: "http-" + response.status };
    const contentType = response.headers.get("content-type") || "";
    if (!/html/i.test(contentType)) return { ok: false, error: "not-html" };
    const html = await response.text();
    const nextDoc = new DOMParser().parseFromString(html, "text/html");
    const protectedNode = (node) =>
      node &&
      node.nodeType === 1 &&
      (node.hasAttribute("data-source-browser-ui") ||
        (node.id && node.id.indexOf("__sb-") === 0) ||
        node.tagName === "SCRIPT");
    const cloneNew = (node) => {
      if (protectedNode(node)) return null;
      return document.importNode(node, true);
    };
    const syncAttributes = (oldEl, newEl) => {
      if (!oldEl || !newEl) return;
      for (const attr of [...oldEl.attributes]) {
        if (!newEl.hasAttribute(attr.name)) {
          oldEl.removeAttribute(attr.name);
          changes += 1;
        }
      }
      for (const attr of [...newEl.attributes]) {
        if (oldEl.getAttribute(attr.name) !== attr.value) {
          oldEl.setAttribute(attr.name, attr.value);
          changes += 1;
        }
      }
    };
    const morphChildren = (oldParent, newParent) => {
      const oldKids = [...oldParent.childNodes].filter((node) => !protectedNode(node));
      const newKids = [...newParent.childNodes].filter((node) => !protectedNode(node) && node.nodeType !== 8);
      const count = Math.max(oldKids.length, newKids.length);
      for (let i = 0; i < count; i += 1) {
        const oldNode = oldKids[i];
        const newNode = newKids[i];
        if (!oldNode && newNode) {
          const clone = cloneNew(newNode);
          if (clone) {
            oldParent.appendChild(clone);
            changes += 1;
          }
          continue;
        }
        if (oldNode && !newNode) {
          oldParent.removeChild(oldNode);
          changes += 1;
          continue;
        }
        if (oldNode && newNode) morphNode(oldNode, newNode);
      }
    };
    const morphNode = (oldNode, newNode) => {
      if (oldNode.nodeType !== newNode.nodeType || (oldNode.nodeType === 1 && oldNode.tagName !== newNode.tagName)) {
        const clone = cloneNew(newNode);
        if (clone) {
          oldNode.replaceWith(clone);
          changes += 1;
        }
        return;
      }
      if (oldNode.nodeType === 3) {
        if (oldNode.textContent !== newNode.textContent) {
          oldNode.textContent = newNode.textContent;
          changes += 1;
        }
        return;
      }
      if (oldNode.nodeType === 1) {
        if (oldNode.tagName === "SCRIPT") return;
        syncAttributes(oldNode, newNode);
        morphChildren(oldNode, newNode);
      }
    };
    if (nextDoc.title && nextDoc.title !== document.title) {
      document.title = nextDoc.title;
      changes += 1;
    }
    syncAttributes(document.documentElement, nextDoc.documentElement);
    syncAttributes(document.body, nextDoc.body);
    const stamp = String(Date.now());
    const oldLinks = [...document.head.querySelectorAll('link[rel~="stylesheet"]')];
    const newLinks = [...nextDoc.head.querySelectorAll('link[rel~="stylesheet"]')];
    for (const newLink of newLinks) {
      const raw = newLink.getAttribute("href");
      if (!raw) continue;
      let target;
      try {
        target = new URL(raw, location.href);
      } catch {
        continue;
      }
      const existing = oldLinks.find((link) => {
        try {
          const current = new URL(link.getAttribute("href"), location.href);
          return current.origin === target.origin && current.pathname === target.pathname;
        } catch {
          return false;
        }
      });
      if (existing) {
        target.searchParams.set("__sb", stamp);
        if (existing.getAttribute("href") !== target.href) {
          existing.setAttribute("href", target.href);
          changes += 1;
        }
      } else {
        const clone = document.importNode(newLink, true);
        clone.setAttribute("data-source-browser-ui", "true");
        document.head.appendChild(clone);
        changes += 1;
      }
    }
    const oldInline = [...document.head.querySelectorAll("style:not([data-source-browser-ui])")];
    const newInline = [...nextDoc.head.querySelectorAll("style")];
    for (let i = 0; i < newInline.length; i += 1) {
      const styleNode = newInline[i];
      const text = styleNode.textContent || "";
      if (oldInline[i]) {
        if (oldInline[i].textContent !== text) {
          oldInline[i].textContent = text;
          changes += 1;
        }
      } else {
        const clone = document.importNode(styleNode, true);
        document.head.appendChild(clone);
        changes += 1;
      }
    }
    if (document.body && nextDoc.body) morphChildren(document.body, nextDoc.body);
    return { ok: true, changes, title: document.title };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  } finally {
    window.__sbSoftRefreshBusy = false;
  }
})()`;
}
