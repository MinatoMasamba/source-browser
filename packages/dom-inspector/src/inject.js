(() => {
  if (window.__sourceBrowserInspector) return "already-installed";

  const MARKER = "__SB_EVENT__";
  const OVERLAY_ID = "__sb-overlay-root";
  const STYLE_ID = "__sb-style-overrides";
  const HOVER_ID = "__sb-hover-box";
  const LABEL_ID = "__sb-hover-label";

  const state = {
    enabled: false,
    selections: [],
    boxes: new Map(),
    overrides: new Map(),
  };

  const KEY_STYLE_PROPS = [
    "display", "position", "top", "right", "bottom", "left", "z-index", "float", "clear",
    "width", "height", "min-width", "min-height", "max-width", "max-height", "box-sizing",
    "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding-top", "padding-right", "padding-bottom", "padding-left",
    "border-top-width", "border-right-width", "border-bottom-width", "border-left-width",
    "border-style", "border-color", "border-radius",
    "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing",
    "text-align", "text-decoration", "text-transform", "white-space", "color",
    "background-color", "background-image", "background-size", "background-position",
    "background-repeat", "opacity", "visibility", "overflow-x", "overflow-y",
    "box-shadow", "outline-color", "outline-width", "outline-style", "outline-offset",
    "cursor", "pointer-events", "transform", "transition", "animation",
    "flex-direction", "flex-wrap", "justify-content", "align-items", "align-content", "align-self",
    "flex-grow", "flex-shrink", "flex-basis", "order", "gap", "row-gap", "column-gap",
    "grid-template-columns", "grid-template-rows", "grid-auto-flow", "grid-column", "grid-row",
    "aspect-ratio", "object-fit", "list-style", "vertical-align",
  ];

  function emit(payload) {
    try {
      console.debug(MARKER + JSON.stringify(payload));
    } catch (error) {
      console.debug(MARKER + JSON.stringify({ type: "error", message: String(error) }));
    }
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`);
  }

  function isUniqueSelector(selector) {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  }

  function buildSelector(element) {
    if (!(element instanceof Element)) return "";
    if (element.id) {
      const byId = `#${cssEscape(element.id)}`;
      if (isUniqueSelector(byId)) return byId;
    }
    const parts = [];
    let current = element;
    let depth = 0;
    while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.documentElement && depth < 8) {
      let part = current.tagName.toLowerCase();
      const classes = [...current.classList].filter(Boolean).slice(0, 2);
      if (classes.length) part += `.${classes.map(cssEscape).join(".")}`;
      const parent = current.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter((child) => child.tagName === current.tagName);
        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          part += `:nth-of-type(${index})`;
        }
      }
      parts.unshift(part);
      const candidate = parts.join(" > ");
      if (isUniqueSelector(candidate)) return candidate;
      current = parent;
      depth += 1;
    }
    return parts.join(" > ");
  }

  function truncate(value, max) {
    const text = String(value ?? "");
    return text.length > max ? `${text.slice(0, max)}…` : text;
  }

  function describeElement(element) {
    if (!(element instanceof Element)) return null;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    const keyStyles = {};
    for (const prop of KEY_STYLE_PROPS) {
      const value = style.getPropertyValue(prop);
      if (value) keyStyles[prop] = value;
    }
    const computedCss = {};
    for (let i = 0; i < style.length; i += 1) {
      const prop = style[i];
      if (prop.startsWith("--")) continue;
      const value = style.getPropertyValue(prop);
      if (value && value !== "none" && value !== "normal" && value !== "auto") computedCss[prop] = value;
    }
    const attributes = {};
    for (const attr of element.attributes) {
      if (attr.name.toLowerCase() === "value" && /password|secret|token/i.test(`${element.name} ${element.id}`)) {
        attributes[attr.name] = "***";
      } else {
        attributes[attr.name] = truncate(attr.value, 300);
      }
    }
    const ancestors = [];
    let parent = element.parentElement;
    let guard = 0;
    while (parent && guard < 6) {
      ancestors.push({
        tag: parent.tagName.toLowerCase(),
        selector: buildSelector(parent),
        id: parent.id || null,
        className: typeof parent.className === "string" ? parent.className : null,
      });
      parent = parent.parentElement;
      guard += 1;
    }
    const parentEl = element.parentElement;
    const siblings = parentEl ? [...parentEl.children].filter((child) => child.tagName === element.tagName) : [];
    const classNameString = typeof element.className === "string" ? element.className : "";
    const similarSiblings = siblings.filter((child) => (typeof child.className === "string" ? child.className : "") === classNameString);
    const stableKey = element.id || element.getAttribute("data-key") || element.getAttribute("data-id") || element.getAttribute("data-testid") || element.getAttribute("data-action") || element.getAttribute("data-merchant") || null;
    return {
      selector: buildSelector(element),
      tag: element.tagName.toLowerCase(),
      id: element.id || null,
      className: typeof element.className === "string" ? element.className : null,
      attributes,
      html: truncate(element.outerHTML, 8000),
      text: truncate(element.innerText ?? element.textContent ?? "", 600),
      keyStyles,
      computedCss,
      dimensions: {
        x: Math.round(rect.x * 100) / 100,
        y: Math.round(rect.y * 100) / 100,
        width: Math.round(rect.width * 100) / 100,
        height: Math.round(rect.height * 100) / 100,
        top: Math.round(rect.top * 100) / 100,
        right: Math.round(rect.right * 100) / 100,
        bottom: Math.round(rect.bottom * 100) / 100,
        left: Math.round(rect.left * 100) / 100,
      },
      parent: parentEl
        ? {
            tag: parentEl.tagName.toLowerCase(),
            selector: buildSelector(parentEl),
            id: parentEl.id || null,
            className: typeof parentEl.className === "string" ? parentEl.className : null,
            html: truncate(parentEl.outerHTML, 2000),
          }
        : null,
      ancestors,
      repeat: {
        count: similarSiblings.length,
        totalSiblings: siblings.length,
        stableKey,
        stable: Boolean(stableKey),
      },
      url: location.href,
      title: document.title,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
      },
      timestamp: Date.now(),
    };
  }

  function ensureOverlayRoot() {
    let root = document.getElementById(OVERLAY_ID);
    if (root) return root;
    root = document.createElement("div");
    root.id = OVERLAY_ID;
    root.setAttribute("data-source-browser-ui", "true");
    root.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:2147483646;display:none;contain:layout style;";
    const hover = document.createElement("div");
    hover.id = HOVER_ID;
    hover.style.cssText =
      "position:fixed;pointer-events:none;border:2px solid #38bdf8;background:rgba(56,189,248,0.12);box-sizing:border-box;display:none;border-radius:2px;transition:none;";
    const label = document.createElement("div");
    label.id = LABEL_ID;
    label.style.cssText =
      "position:fixed;pointer-events:none;display:none;background:#0f172a;color:#e2e8f0;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 6px;border-radius:4px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.35);";
    root.append(hover, label);
    (document.body || document.documentElement).appendChild(root);
    return root;
  }

  function placeBox(box, rect, color, labelText) {
    box.style.display = "block";
    box.style.left = `${rect.left}px`;
    box.style.top = `${rect.top}px`;
    box.style.width = `${Math.max(rect.width, 1)}px`;
    box.style.height = `${Math.max(rect.height, 1)}px`;
    box.style.borderColor = color;
    if (labelText) {
      box.style.borderWidth = "2px";
      box.style.borderStyle = "solid";
      box.style.background = "transparent";
    }
  }

  function drawSelectionBoxes() {
    const root = ensureOverlayRoot();
    for (const [element, box] of state.boxes.entries()) {
      if (!element.isConnected) {
        box.remove();
        state.boxes.delete(element);
        continue;
      }
      const rect = element.getBoundingClientRect();
      placeBox(box, rect, "#f97316", false);
      box.dataset.sourceBrowserUi = "true";
    }
    if (state.boxes.size > 0) root.style.display = "block";
  }

  function updateHover(target, x, y) {
    ensureOverlayRoot();
    const hover = document.getElementById(HOVER_ID);
    const label = document.getElementById(LABEL_ID);
    if (!target || target.closest(`#${OVERLAY_ID}`)) {
      hover.style.display = "none";
      label.style.display = "none";
      return;
    }
    const rect = target.getBoundingClientRect();
    hover.style.display = "block";
    hover.style.left = `${rect.left}px`;
    hover.style.top = `${rect.top}px`;
    hover.style.width = `${Math.max(rect.width, 1)}px`;
    hover.style.height = `${Math.max(rect.height, 1)}px`;
    hover.style.borderColor = "#38bdf8";
    hover.style.background = "rgba(56,189,248,0.12)";
    const classes = [...target.classList].slice(0, 2).map((c) => `.${c}`).join("");
    label.textContent = `${target.tagName.toLowerCase()}${classes}  ${Math.round(rect.width)}×${Math.round(rect.height)}`;
    label.style.display = "block";
    const labelTop = rect.top > 24 ? rect.top - 22 : rect.bottom + 4;
    label.style.left = `${Math.min(Math.max(rect.left, 4), Math.max(window.innerWidth - 220, 4))}px`;
    label.style.top = `${Math.max(labelTop, 4)}px`;
  }

  function emitSelection(primary) {
    drawSelectionBoxes();
    const selected = state.selections.filter((el) => el && el.isConnected);
    const contexts = selected.map((el) => describeElement(el)).filter(Boolean);
    const primaryContext = primary ? describeElement(primary) : contexts[0] ?? null;
    emit({
      type: "selection",
      context: primaryContext,
      elements: contexts,
      count: contexts.length,
      primary: primaryContext,
    });
  }

  function selectElement(element, additive) {
    if (!(element instanceof Element) || element.closest(`#${OVERLAY_ID}`)) return;
    if (!additive) {
      for (const box of state.boxes.values()) box.remove();
      state.boxes.clear();
      state.selections = [];
    }
    const existingIndex = state.selections.indexOf(element);
    let removed = false;
    if (additive && existingIndex !== -1) {
      state.selections.splice(existingIndex, 1);
      const box = state.boxes.get(element);
      if (box) box.remove();
      state.boxes.delete(element);
      removed = true;
    } else {
      state.selections.push(element);
    }
    if (!removed && !state.boxes.has(element)) {
      const box = document.createElement("div");
      box.setAttribute("data-source-browser-ui", "true");
      box.style.cssText =
        "position:fixed;pointer-events:none;border:2px solid #f97316;background:rgba(249,115,22,0.10);box-sizing:border-box;z-index:2147483647;";
      document.body.appendChild(box);
      state.boxes.set(element, box);
    }
    drawSelectionBoxes();
    const nextPrimary = removed ? state.selections[state.selections.length - 1] ?? null : element;
    emitSelection(nextPrimary);
  }

  function extractAt(x, y) {
    const element = document.elementFromPoint(x, y);
    if (!element || element.closest(`#${OVERLAY_ID}`)) return null;
    return describeElement(element);
  }

  function onMouseMove(event) {
    if (!state.enabled) return;
    const target = event.target instanceof Element ? event.target : null;
    updateHover(target, event.clientX, event.clientY);
  }

  function onClick(event) {
    if (!state.enabled) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(`#${OVERLAY_ID}`)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    selectElement(target, true);
  }

  function onKeyDown(event) {
    if (!state.enabled) return;
    if (event.key === "Escape") {
      state.enabled = false;
      clear();
      emit({ type: "mode", enabled: false, reason: "escape" });
      emit({ type: "selection", context: null, elements: [], count: 0, primary: null });
    }
  }

  function enable() {
    state.enabled = true;
    const root = ensureOverlayRoot();
    root.style.display = "block";
    window.addEventListener("mousemove", onMouseMove, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKeyDown, true);
    emit({ type: "mode", enabled: true });
    return true;
  }

  function disable() {
    state.enabled = false;
    const root = document.getElementById(OVERLAY_ID);
    if (root) root.style.display = "none";
    const hover = document.getElementById(HOVER_ID);
    const label = document.getElementById(LABEL_ID);
    if (hover) hover.style.display = "none";
    if (label) label.style.display = "none";
    window.removeEventListener("mousemove", onMouseMove, true);
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("keydown", onKeyDown, true);
    emit({ type: "mode", enabled: false });
    return true;
  }

  function clear() {
    for (const box of state.boxes.values()) box.remove();
    state.boxes.clear();
    state.selections = [];
  }

  function selectBySelector(selector, additive = false) {
    let element;
    try {
      element = document.querySelector(selector);
    } catch {
      return false;
    }
    if (!element) return false;
    selectElement(element, additive);
    return true;
  }

  function applyStyle(selector, property, value) {
    const key = `${selector}`;
    const declarations = state.overrides.get(key) ?? new Map();
    declarations.set(property, value);
    state.overrides.set(key, declarations);
    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      styleEl.setAttribute("data-source-browser-ui", "true");
      (document.head || document.documentElement).appendChild(styleEl);
    }
    const css = [...state.overrides.entries()]
      .map(([sel, decls]) => {
        const body = [...decls.entries()]
          .map(([prop, val]) => `${prop}: ${val} !important;`)
          .join(" ");
        return `${sel} { ${body} }`;
      })
      .join("\n");
    styleEl.textContent = css;
    return true;
  }

  function removeStyle(selector, property) {
    if (!property) {
      state.overrides.delete(selector);
    } else {
      const decls = state.overrides.get(selector);
      if (decls) decls.delete(property);
    }
    const styleEl = document.getElementById(STYLE_ID);
    if (styleEl) {
      const css = [...state.overrides.entries()]
        .map(([sel, decls]) => {
          const body = [...decls.entries()]
            .map(([prop, val]) => `${prop}: ${val} !important;`)
            .join(" ");
          return `${sel} { ${body} }`;
        })
        .join("\n");
      styleEl.textContent = css;
    }
    return true;
  }

  function getSelection() {
    const selected = state.selections.filter((el) => el && el.isConnected);
    const contexts = selected.map((el) => describeElement(el)).filter(Boolean);
    return { count: contexts.length, context: contexts[0] ?? null, elements: contexts };
  }

  function getOverrides() {
    return [...state.overrides.entries()].map(([selector, decls]) => ({
      selector,
      declarations: Object.fromEntries(decls.entries()),
    }));
  }

  window.__sourceBrowserInspector = {
    enable,
    disable,
    clear,
    selectBySelector,
    applyStyle,
    removeStyle,
    getSelection,
    getOverrides,
    extractAt,
    describeElement,
    buildSelector,
    get enabled() {
      return state.enabled;
    },
  };

  emit({ type: "installed", url: location.href });
  return "installed";
})();
