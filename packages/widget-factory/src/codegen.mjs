import { resolveProps } from "./registry.mjs";

const ICONS = {
  check: '<path d="M5 12.5l4 4L19 7"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  edit: '<path d="M4 20h4l11-11-4-4L4 16v4z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function cssId(instance) {
  return `wf-${String(instance.id ?? "widget").replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function px(value) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number") return `${value}px`;
  return String(value);
}

function iconSvg(name, size = 18) {
  const key = String(name ?? "").trim().toLowerCase();
  if (!key) return "";
  const path = ICONS[key];
  if (!path) return `<span class="wf-icon-glyph" aria-hidden="true">${escapeHtml(name)}</span>`;
  return `<svg class="wf-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function effectCss(instance, rootClass, props) {
  const effects = (instance.effects ?? []).filter((effect) => effect.enabled !== false);
  if (!effects.length) return "";
  const reduced = props.reducedMotion !== false;
  let css = "";
  for (const effect of effects) {
    const trigger = effect.trigger ?? "hover";
    const property = effect.property ?? "transform.scale";
    const intensity = Number(effect.intensity ?? (property === "transform.scale" ? 1.03 : 1));
    const duration = Math.max(0, Number(effect.duration ?? 160));
    const delay = Math.max(0, Number(effect.delay ?? 0));
    const easing = effect.easing ?? "ease-out";
    const repeat = effect.repeat === "infinite" ? "infinite" : "1";
    const base = `transition: transform ${duration}ms ${easing} ${delay}ms, opacity ${duration}ms ${easing} ${delay}ms, background-color ${duration}ms ${easing} ${delay}ms;`;
    let active = "";
    if (property === "transform.scale") active = `transform: scale(${intensity});`;
    else if (property === "opacity") active = `opacity: ${intensity};`;
    else if (property === "transform.translateY") active = `transform: translateY(${intensity}px);`;
    else if (property === "background") active = `background-color: ${effect.value ?? "#1d4ed8"};`;
    const selector = trigger === "hover" ? `${rootClass}:hover` : trigger === "focus" ? `${rootClass}:focus-visible` : trigger === "press" ? `${rootClass}:active` : rootClass;
    if (trigger === "hover") {
      css += `${rootClass}{${base}}\n@media (hover: hover) and (pointer: fine){${selector}{${active}}}\n`;
    } else if (trigger === "load") {
      css += `@keyframes ${cssId(instance)}-load{from{opacity:0;${property === "transform.scale" ? `transform:scale(${Number(intensity) > 1 ? 1 / intensity : intensity})` : ""}}to{opacity:1;${property === "transform.scale" ? "transform:scale(1)" : ""}}}\n${rootClass}{animation:${cssId(instance)}-load ${duration}ms ${easing} ${delay}ms ${repeat} both;}\n`;
    } else {
      css += `${rootClass}{${base}}\n${selector}{${active}}\n`;
    }
  }
  if (reduced) {
    css += `@media (prefers-reduced-motion: reduce){${rootClass},${rootClass} *{transition-duration:0.01ms !important;animation-duration:0.01ms !important;animation-iteration-count:1 !important;}}\n`;
  }
  return css;
}

function rootStyle(props, defaults = {}) {
  const parts = [];
  const add = (name, value) => {
    if (value !== undefined && value !== null && value !== "" && value !== "auto" && value !== "none") parts.push(`${name}:${value}`);
  };
  add("width", px(props.width));
  add("height", px(props.height));
  add("min-width", px(props.minWidth));
  add("max-width", px(props.maxWidth));
  add("background", props.background);
  add("color", props.color);
  add("border", Number(props.borderWidth ?? 0) > 0 ? `${Number(props.borderWidth)}px solid ${props.borderColor ?? "#e2e8f0"}` : "");
  add("border-radius", Number(props.radius) > 0 ? px(props.radius) : "");
  add("font-size", Number(props.fontSize) > 0 ? px(props.fontSize) : "");
  add("font-weight", props.fontWeight);
  add("padding", props.paddingX !== undefined || props.paddingY !== undefined ? `${Number(props.paddingY ?? 0)}px ${Number(props.paddingX ?? 0)}px` : "");
  if (props.shadow && props.shadow !== "none") {
    const shadows = { sm: "0 1px 3px rgba(15,23,42,.10)", md: "0 8px 24px rgba(15,23,42,.10)", lg: "0 18px 48px rgba(15,23,42,.16)" };
    add("box-shadow", shadows[props.shadow]);
  }
  if (defaults.gap !== undefined) add("gap", px(defaults.gap));
  return parts.join(";");
}

function collectRuntime(tree) {
  const flags = { checklist: false, form: false, modal: false, tabs: false, dismiss: false, header: false };
  const visit = (node) => {
    if (node.definition?.id === "checklist") flags.checklist = true;
    if (node.definition?.id === "form") flags.form = true;
    if (node.definition?.id === "modal") flags.modal = true;
    if (node.definition?.id === "tabs") flags.tabs = true;
    if (["alert", "notification"].includes(node.definition?.id)) flags.dismiss = true;
    if (["header", "topbar", "bottombar", "sidebar"].includes(node.definition?.id)) flags.header = true;
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree);
  return flags;
}

function renderHtmlNode(node, ctx) {
  const { definition, props, children } = node;
  const cls = cssId(node);
  const id = escapeAttr(node.id);
  const type = definition.id;
  const data = `data-widget-type="${escapeAttr(type)}" data-widget-instance="${id}"`;
  const aria = props.ariaLabel ? ` aria-label="${escapeAttr(props.ariaLabel)}"` : "";
  const disabled = props.disabled ? " disabled" : "";
  const loading = props.loading ? " aria-busy=\"true\"" : "";
  const renderChildren = (slot) =>
    children
      .filter((child) => !slot || (child.slot ?? "default") === slot)
      .map((child) => renderHtmlNode(child, ctx))
      .join("");

  if (type === "button" || type === "icon-button") {
    const icon = props.icon ? iconSvg(props.icon, 18) : "";
    const label = props.text ? `<span>${escapeHtml(props.text)}</span>` : "";
    const inner = props.iconPosition === "end" ? `${label}${icon}` : `${icon}${label}`;
    return `<button ${data} class="${cls} wf-button" type="${escapeAttr(props.type ?? "button")}"${aria}${disabled}${loading} data-wf-loading="${props.loading ? "true" : "false"}">${inner}</button>`;
  }
  if (type === "link") {
    const ext = props.external || props.target === "_blank";
    return `<a ${data} class="${cls} wf-link" href="${escapeAttr(props.href ?? "#")}"${props.target === "_blank" ? ' target="_blank" rel="noopener noreferrer"' : ""}${ext ? ' data-external="true"' : ""}${aria}>${escapeHtml(props.text)}</a>`;
  }
  if (type === "switch") {
    return `<label ${data} class="${cls} wf-switch"${aria}><input type="checkbox" role="switch" name="${escapeAttr(props.name ?? "switch")}"${props.checked ? " checked" : ""}${disabled}><span class="wf-switch-track" aria-hidden="true"><span class="wf-switch-thumb"></span></span><span>${escapeHtml(props.label)}</span></label>`;
  }
  if (["text-field", "textarea", "date", "search"].includes(type)) {
    const inputId = `${cls}-input`;
    const helpId = props.helper ? `${cls}-help` : "";
    const errorId = props.error ? `${cls}-error` : "";
    const described = [helpId, errorId].filter(Boolean).join(" ") || "";
    const common = `id="${inputId}" name="${escapeAttr(props.name ?? "field")}"${props.required ? " required" : ""}${disabled}${aria}${props.value ? ` value="${escapeAttr(props.value)}"` : ""}${props.placeholder ? ` placeholder="${escapeAttr(props.placeholder)}"` : ""}${props.error ? ' aria-invalid="true"' : ""}${described ? ` aria-describedby="${described}"` : ""}`;
    let control;
    if (type === "textarea") control = `<textarea class="wf-control" ${common.replace(/ value="[^"]*"/, "")} rows="${Number(props.rows ?? 4)}"${Number(props.maxLength) > 0 ? ` maxlength="${Number(props.maxLength)}"` : ""}>${escapeHtml(props.value ?? "")}</textarea>`;
    else if (type === "date") control = `<input class="wf-control" type="date" ${common}${props.min ? ` min="${escapeAttr(props.min)}"` : ""}${props.max ? ` max="${escapeAttr(props.max)}"` : ""}>`;
    else if (type === "search") control = `<div class="wf-input-wrap">${iconSvg(props.icon || "search", 16)}<input class="wf-control" type="search" ${common}></div>`;
    else control = `<input class="wf-control" type="${escapeAttr(props.inputType ?? "text")}" ${common}${Number(props.minLength) > 0 ? ` minlength="${Number(props.minLength)}"` : ""}${Number(props.maxLength) > 0 ? ` maxlength="${Number(props.maxLength)}"` : ""}${props.pattern ? ` pattern="${escapeAttr(props.pattern)}"` : ""}${props.autocomplete ? ` autocomplete="${escapeAttr(props.autocomplete)}"` : ""}>`;
    return `<div ${data} class="${cls} wf-field"><label for="${inputId}">${escapeHtml(props.label)}${props.required ? ' <span class="wf-required" aria-hidden="true">*</span>' : ""}</label>${control}${props.helper ? `<p class="wf-help" id="${helpId}">${escapeHtml(props.helper)}</p>` : ""}${props.error ? `<p class="wf-error" id="${errorId}" role="alert">${escapeHtml(props.error)}</p>` : ""}</div>`;
  }
  if (type === "checkbox" || type === "radio") {
    return `<label ${data} class="${cls} wf-check"><input type="${type}" name="${escapeAttr(type === "radio" ? props.group ?? props.name ?? "choix" : props.name ?? "consent")}"${props.value ? ` value="${escapeAttr(props.value)}"` : ""}${props.checked ? " checked" : ""}${props.required ? " required" : ""}${disabled}${aria}><span>${escapeHtml(props.label)}</span>${props.error ? `<span class="wf-error" role="alert">${escapeHtml(props.error)}</span>` : ""}</label>`;
  }
  if (type === "select") {
    const options = (props.options ?? []).map((option) => `<option value="${escapeAttr(option.value)}"${String(option.value) === String(props.value ?? "") ? " selected" : ""}>${escapeHtml(option.label)}</option>`).join("");
    return `<div ${data} class="${cls} wf-field"><label for="${cls}-input">${escapeHtml(props.label)}${props.required ? ' <span class="wf-required" aria-hidden="true">*</span>' : ""}</label><select id="${cls}-input" class="wf-control" name="${escapeAttr(props.name ?? "selection")}"${props.required ? " required" : ""}${disabled}${aria}>${props.placeholder ? `<option value="">${escapeHtml(props.placeholder)}</option>` : ""}${options}</select>${props.error ? `<p class="wf-error" role="alert">${escapeHtml(props.error)}</p>` : ""}</div>`;
  }
  if (type === "item") {
    return `<div ${data} class="${cls} wf-item"${aria}>${props.icon ? iconSvg(props.icon) : ""}<div class="wf-item-body">${props.title ? `<div class="wf-item-title">${escapeHtml(props.title)}</div>` : ""}${props.description ? `<div class="wf-item-desc">${escapeHtml(props.description)}</div>` : ""}${props.meta ? `<div class="wf-item-meta">${escapeHtml(props.meta)}</div>` : ""}${renderChildren("default")}</div></div>`;
  }
  if (type === "list") {
    const tag = props.ordered ? "ol" : "div";
    return `<${tag} ${data} class="${cls} wf-list"${aria}>${renderChildren("default")}</${tag}>`;
  }
  if (type === "checklist") {
    const tasks = props.tasks ?? [];
    const done = tasks.filter((task) => task.done).length;
    const rows = tasks.map((task, index) => `<label class="wf-check wf-task"><input type="checkbox" data-wf-task="${escapeAttr(task.id ?? `task-${index}`)}"${task.done ? " checked" : ""}><span>${escapeHtml(task.label)}</span></label>`).join("");
    const counter = props.showCounter ? `<span class="wf-counter" data-wf-counter data-wf-format="${escapeAttr(props.counterFormat ?? "{done}/{total}")}" aria-live="polite">${(props.counterFormat ?? "{done}/{total}").replace("{done}", String(done)).replace("{total}", String(tasks.length))}</span>` : "";
    return `<section ${data} class="${cls} wf-checklist"${aria}><div class="wf-checklist-head"><h3>${escapeHtml(props.title ?? "Tâches")}</h3>${counter}</div><div class="wf-tasks">${rows || '<p class="wf-muted">Aucune tâche</p>'}</div></section>`;
  }
  if (type === "table") {
    const columns = props.columns ?? [];
    const head = columns.map((column) => `<th scope="col">${escapeHtml(column.label ?? column.value)}</th>`).join("");
    const rows = (props.rows ?? []).map((row) => `<tr>${columns.map((column) => `<td>${escapeHtml(row[column.value] ?? "")}</td>`).join("")}</tr>`).join("");
    return `<div ${data} class="${cls} wf-table-wrap"><table class="wf-table"${aria}><caption>${escapeHtml(props.caption ?? "Tableau")}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  if (type === "grid") {
    return `<div ${data} class="${cls} wf-grid" style="--wf-cols:${Number(props.columns ?? 2)}"${aria}>${renderChildren("default")}</div>`;
  }
  if (["container", "row", "column", "section", "panel"].includes(type)) {
    const tag = type === "section" ? "section" : type === "panel" ? "aside" : props.tag ?? "div";
    const heading = type === "panel" && props.title ? `<h3 class="wf-panel-title">${escapeHtml(props.title)}</h3>` : "";
    return `<${tag} ${data} class="${cls} wf-container wf-${type}"${aria}>${heading}${renderChildren("default")}</${tag}>`;
  }
  if (type === "card") {
    const header = renderChildren("header");
    const footer = renderChildren("footer");
    return `<article ${data} class="${cls} wf-card"${aria}>${props.title || props.subtitle ? `<header class="wf-card-head">${props.title ? `<h3>${escapeHtml(props.title)}</h3>` : ""}${props.subtitle ? `<p>${escapeHtml(props.subtitle)}</p>` : ""}${header}</header>` : header}<div class="wf-card-body">${renderChildren("default")}</div>${footer ? `<footer class="wf-card-foot">${footer}</footer>` : ""}</article>`;
  }
  if (["header", "topbar", "bottombar", "sidebar"].includes(type)) {
    const tag = "header";
    const nav = (props.navItems ?? []).map((entry) => `<a href="${escapeAttr(entry.value ?? "#")}">${escapeHtml(entry.label ?? entry)}</a>`).join("");
    const brandSlot = renderChildren("brand");
    const navSlot = renderChildren("nav");
    const actionSlot = renderChildren("actions");
    return `<${tag} ${data} class="${cls} wf-header wf-${type}"${aria}><div class="wf-header-brand">${props.logo && /^(https?:|\/|data:)/.test(props.logo) ? `<img src="${escapeAttr(props.logo)}" alt="" width="32" height="32">` : ""}${brandSlot || `<span>${escapeHtml(props.brand ?? "")}</span>`}</div><button type="button" class="wf-nav-toggle" aria-expanded="false" aria-label="Ouvrir la navigation">${iconSvg("menu")}</button><nav class="wf-header-nav" aria-label="Navigation principale">${nav}${navSlot}</nav><div class="wf-header-actions">${actionSlot}${props.showProfile ? `<span class="wf-profile">${iconSvg("user", 16)}<span>${escapeHtml(props.profileName ?? "Mon compte")}</span></span>` : ""}</div></${tag}>`;
  }
  if (type === "footer") {
    return `<footer ${data} class="${cls} wf-footer"${aria}>${renderChildren("default")}<p>${escapeHtml(props.text ?? "")}</p></footer>`;
  }
  if (type === "tabs") {
    const tabs = props.tabs ?? [];
    const active = String(props.active ?? tabs[0]?.value ?? "");
    const buttons = tabs.map((tab) => `<button type="button" role="tab" id="${cls}-tab-${escapeAttr(tab.value)}" aria-controls="${cls}-panel-${escapeAttr(tab.value)}" aria-selected="${String(tab.value) === active}" tabindex="${String(tab.value) === active ? "0" : "-1"}">${escapeHtml(tab.label)}</button>`).join("");
    const panels = tabs.map((tab) => `<div role="tabpanel" id="${cls}-panel-${escapeAttr(tab.value)}" aria-labelledby="${cls}-tab-${escapeAttr(tab.value)}"${String(tab.value) === active ? "" : " hidden"}>${escapeHtml(tab.label)}</div>`).join("");
    return `<div ${data} class="${cls} wf-tabs"${aria}><div class="wf-tablist" role="tablist">${buttons}</div>${panels}</div>`;
  }
  if (type === "breadcrumb") {
    const items = props.items ?? [];
    const lis = items.map((entry, index) => `<li>${index === items.length - 1 ? `<span aria-current="page">${escapeHtml(entry.label)}</span>` : `<a href="${escapeAttr(entry.value ?? "#")}">${escapeHtml(entry.label)}</a>`}</li>`).join("");
    return `<nav ${data} class="${cls} wf-breadcrumb" aria-label="Fil d'Ariane"${aria}><ol>${lis}</ol></nav>`;
  }
  if (type === "menu-item" || type === "submenu") {
    return `<div ${data} class="${cls} wf-menu-item"${aria}><a href="${escapeAttr(props.href ?? "#")}"${props.active ? ' aria-current="page"' : ""}>${props.icon ? iconSvg(props.icon, 16) : ""}<span>${escapeHtml(props.label)}</span></a>${type === "submenu" && props.open ? `<div class="wf-submenu">${renderChildren("default")}</div>` : renderChildren("default")}</div>`;
  }
  if (type === "form") {
    const fields = renderChildren("fields");
    const actions = renderChildren("actions");
    const action = props.action ? ` action="${escapeAttr(props.action)}"` : "";
    const handler = props.action && /^[A-Za-z_$][\w$]*$/.test(props.action) ? ` data-wf-handler="${escapeAttr(props.action)}"` : "";
    return `<form ${data} class="${cls} wf-form" method="${escapeAttr(props.method ?? "post")}"${action}${handler}${aria} novalidate><h3>${escapeHtml(props.title ?? "Formulaire")}</h3>${props.description ? `<p class="wf-form-desc">${escapeHtml(props.description)}</p>` : ""}<div class="wf-form-error" role="alert" hidden>${escapeHtml(props.errorMessage ?? "")}</div><div class="wf-form-fields">${fields || renderChildren("default")}</div><div class="wf-form-actions">${actions || `<button type="submit" class="wf-button wf-submit">${escapeHtml(props.submitLabel ?? "Envoyer")}</button>`}</div></form>`;
  }
  if (type === "field-group") {
    return `<fieldset ${data} class="${cls} wf-field-group"${aria}><legend>${escapeHtml(props.legend ?? "")}</legend>${props.description ? `<p>${escapeHtml(props.description)}</p>` : ""}${renderChildren("default")}</fieldset>`;
  }
  if (type === "actions-bar") {
    return `<div ${data} class="${cls} wf-actions-bar" style="justify-content:${props.align === "start" ? "flex-start" : props.align === "between" ? "space-between" : props.align === "center" ? "center" : "flex-end"}"${aria}>${renderChildren("default")}</div>`;
  }
  if (type === "text") {
    const tag = props.as ?? "p";
    return `<${tag} ${data} class="${cls} wf-text"${aria}>${escapeHtml(props.text ?? "")}</${tag}>`;
  }
  if (type === "image") {
    return `<img ${data} class="${cls} wf-image" src="${escapeAttr(props.src ?? "")}" alt="${escapeAttr(props.alt ?? "")}"${aria}>`;
  }
  if (type === "badge") {
    return `<span ${data} class="${cls} wf-badge"${aria}>${escapeHtml(props.text ?? "")}</span>`;
  }
  if (type === "spinner") {
    return `<div ${data} class="${cls} wf-spinner" role="status" aria-live="polite"${aria}><span class="wf-spinner-ring" aria-hidden="true"></span><span>${escapeHtml(props.label ?? "Chargement…")}</span></div>`;
  }
  if (type === "progress") {
    const value = Math.max(0, Number(props.value ?? 0));
    const max = Math.max(1, Number(props.max ?? 100));
    const pct = Math.min(100, Math.round((value / max) * 100));
    return `<div ${data} class="${cls} wf-progress"${aria}><div class="wf-progress-head"><span>${escapeHtml(props.label ?? "Progression")}</span>${props.showValue ? `<span>${pct}%</span>` : ""}</div><div class="wf-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><div class="wf-progress-bar" style="width:${pct}%"></div></div></div>`;
  }
  if (type === "chart") {
    const data = (props.data ?? []).map((entry) => ({ label: entry.label ?? entry.value, value: Number(entry.value ?? entry) || 0 }));
    const max = Math.max(1, ...data.map((entry) => entry.value));
    const h = Number(props.height ?? 180);
    let body;
    if (props.chartType === "line") {
      const points = data.map((entry, index) => `${data.length === 1 ? 50 : (index / (data.length - 1)) * 100},${100 - (entry.value / max) * 86 - 7}`).join(" ");
      body = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="wf-chart-svg" role="img" aria-label="${escapeAttr(props.title ?? "Graphique")}"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    } else {
      body = `<div class="wf-bars">${data.map((entry) => `<div class="wf-bar-col"><span class="wf-bar" style="height:${Math.round((entry.value / max) * 100)}%"></span><span class="wf-bar-label">${escapeHtml(entry.label)}</span></div>`).join("")}</div>`;
    }
    return `<figure ${data} class="${cls} wf-chart" style="height:${h}px"${aria}><figcaption>${escapeHtml(props.title ?? "Graphique")}</figcaption>${body}</figure>`;
  }
  if (type === "alert" || type === "notification") {
    return `<div ${data} class="${cls} wf-alert wf-alert-${escapeAttr(props.tone ?? "info")}" role="${props.tone === "danger" ? "alert" : "status"}"${aria}>${props.dismissible ? `<button type="button" class="wf-alert-close" aria-label="Fermer la notification">${iconSvg("close", 16)}</button>` : ""}<strong>${escapeHtml(props.title ?? "")}</strong><p>${escapeHtml(props.text ?? "")}</p></div>`;
  }
  if (type === "modal") {
    return `<div ${data} class="${cls} wf-modal-widget"${aria}><button type="button" class="wf-button wf-modal-trigger" aria-haspopup="dialog" aria-expanded="${props.open ? "true" : "false"}">${escapeHtml(props.triggerLabel ?? "Ouvrir")}</button><div class="wf-modal-backdrop" ${props.open ? "" : "hidden"}><div class="wf-modal" role="dialog" aria-modal="true" aria-labelledby="${cls}-title"><h3 id="${cls}-title">${escapeHtml(props.title ?? "")}</h3><p>${escapeHtml(props.text ?? "")}</p>${renderChildren("default")}<div class="wf-modal-actions">${renderChildren("footer")}<button type="button" class="wf-button wf-modal-close">${escapeHtml(props.closeLabel ?? "Fermer")}</button></div></div></div></div>`;
  }
  return `<div ${data} class="${cls}">${renderChildren("default")}</div>`;
}

function widgetCss(tree, ctx) {
  const css = [];
  const base = `
.wf-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font-family:inherit;line-height:1.2;text-decoration:none;box-sizing:border-box;transition:background-color .15s ease,transform .15s ease,box-shadow .15s ease}
.wf-button:focus-visible,.wf-control:focus-visible,.wf-link:focus-visible,.wf-tablist button:focus-visible,.wf-menu-item a:focus-visible,.wf-header-nav a:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.wf-button:disabled,.wf-control:disabled{opacity:.55;cursor:not-allowed}
.wf-button[data-wf-loading="true"]{pointer-events:none;opacity:.8}
.wf-field{display:flex;flex-direction:column;gap:6px;font-family:inherit;box-sizing:border-box}
.wf-field label{font-size:13px;font-weight:600}
.wf-control{font-family:inherit;box-sizing:border-box;width:100%}
.wf-required{color:#dc2626}
.wf-help,.wf-muted{font-size:12px;color:#64748b;margin:0}
.wf-error{font-size:12px;color:#b91c1c;margin:0}
.wf-input-wrap{position:relative;display:flex;align-items:center;gap:8px}
.wf-icon{flex:none}
.wf-check{display:flex;align-items:center;gap:8px;font-family:inherit}
.wf-check input{accent-color:currentColor;width:16px;height:16px}
.wf-item{display:flex;gap:10px;align-items:flex-start;box-sizing:border-box;font-family:inherit}
.wf-item-body{flex:1;min-width:0}
.wf-item-title{font-weight:600}
.wf-item-desc,.wf-item-meta{font-size:12px;color:#64748b}
.wf-list{display:flex;flex-direction:column;margin:0;padding:0;list-style:none}
.wf-checklist{font-family:inherit;box-sizing:border-box}
.wf-checklist-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
.wf-checklist-head h3{margin:0;font-size:16px}
.wf-counter{font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(37,99,235,.1);color:#1d4ed8}
.wf-tasks{display:flex;flex-direction:column;gap:8px}
.wf-task:has(input:checked) span{text-decoration:line-through;color:#64748b}
.wf-table-wrap{overflow-x:auto}
.wf-table{width:100%;border-collapse:collapse;font-family:inherit;font-size:13px}
.wf-table caption{text-align:left;font-weight:600;margin-bottom:6px}
.wf-table th,.wf-table td{padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:left}
.wf-grid{display:grid;grid-template-columns:repeat(var(--wf-cols,2),minmax(0,1fr));gap:var(--wf-gap,12px)}
.wf-container{display:flex;flex-direction:column;box-sizing:border-box;font-family:inherit}
.wf-row{flex-direction:row;flex-wrap:wrap}
.wf-section{width:100%}
.wf-card{font-family:inherit;box-sizing:border-box;display:flex;flex-direction:column}
.wf-card-head h3{margin:0 0 4px;font-size:17px}
.wf-card-head p{margin:0;color:#64748b;font-size:13px}
.wf-card-body{display:flex;flex-direction:column;gap:10px}
.wf-card-foot{margin-top:12px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.wf-header{display:flex;align-items:center;gap:16px;flex-wrap:wrap;font-family:inherit;box-sizing:border-box}
.wf-header-brand{display:flex;align-items:center;gap:8px;font-weight:700}
.wf-header-brand img{border-radius:8px;object-fit:cover}
.wf-header-nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap;flex:1}
.wf-header-nav a,.wf-breadcrumb a{color:inherit;text-decoration:none}
.wf-header-nav a:hover{text-decoration:underline}
.wf-header-actions{display:flex;align-items:center;gap:10px;margin-left:auto}
.wf-profile{display:inline-flex;align-items:center;gap:6px;font-size:13px}
.wf-nav-toggle{display:none;background:transparent;border:1px solid currentColor;border-radius:8px;padding:4px;color:inherit;cursor:pointer}
.wf-footer{font-family:inherit;font-size:13px;color:#475569}
.wf-tabs{font-family:inherit;box-sizing:border-box}
.wf-tablist{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #e2e8f0;margin-bottom:10px}
.wf-tablist button{background:transparent;border:0;padding:8px 12px;cursor:pointer;font:inherit;color:inherit;border-bottom:2px solid transparent}
.wf-tablist button[aria-selected="true"]{border-bottom-color:currentColor;font-weight:700}
.wf-breadcrumb ol{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0;padding:0}
.wf-breadcrumb li+li::before{content:"/";margin-right:6px;opacity:.5}
.wf-menu-item a{display:flex;align-items:center;gap:8px;text-decoration:none;color:inherit}
.wf-menu-item a[aria-current="page"]{font-weight:700}
.wf-submenu{padding-left:16px}
.wf-form{font-family:inherit;box-sizing:border-box;display:flex;flex-direction:column}
.wf-form h3{margin:0 0 4px;font-size:20px}
.wf-form-desc{margin:0 0 8px;color:#64748b;font-size:13px}
.wf-form-fields{display:flex;flex-direction:column}
.wf-form-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}
.wf-form-error{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:10px;padding:8px 10px;font-size:13px}
.wf-field-group{border:0;padding:0;margin:0;display:flex;flex-direction:column;font-family:inherit}
.wf-field-group legend{font-weight:700;margin-bottom:4px}
.wf-actions-bar{display:flex;gap:8px;flex-wrap:wrap}
.wf-image{display:block;box-sizing:border-box}
.wf-badge{display:inline-flex;align-items:center;font-family:inherit;line-height:1.2;white-space:nowrap}
.wf-spinner{display:inline-flex;align-items:center;gap:8px;font-family:inherit;font-size:13px}
.wf-spinner-ring{width:18px;height:18px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:wf-spin 800ms linear infinite}
@keyframes wf-spin{to{transform:rotate(360deg)}}
.wf-progress{font-family:inherit;font-size:13px}
.wf-progress-head{display:flex;justify-content:space-between;margin-bottom:4px}
.wf-progress-track{background:#e2e8f0;border-radius:999px;overflow:hidden}
.wf-progress-bar{height:100%;border-radius:999px}
.wf-chart{margin:0;font-family:inherit;display:flex;flex-direction:column;gap:8px}
.wf-chart figcaption{font-weight:600;font-size:13px}
.wf-bars{flex:1;display:flex;align-items:flex-end;gap:10px;min-height:0}
.wf-bar-col{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%}
.wf-bar{width:70%;border-radius:6px 6px 0 0;min-height:2px}
.wf-bar-label{font-size:11px;color:#64748b}
.wf-chart-svg{flex:1;width:100%;min-height:0;color:currentColor}
.wf-alert{position:relative;font-family:inherit;box-sizing:border-box;font-size:13px}
.wf-alert strong{display:block;margin-bottom:2px}
.wf-alert p{margin:0}
.wf-alert-close{position:absolute;top:6px;right:6px;background:transparent;border:0;color:inherit;cursor:pointer;padding:4px}
.wf-modal-widget{font-family:inherit}
.wf-modal-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999}
.wf-modal-backdrop[hidden]{display:none}
.wf-modal{max-width:480px;width:100%;max-height:90vh;overflow:auto;box-sizing:border-box}
.wf-modal h3{margin:0 0 6px}
.wf-modal-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
@media (max-width:640px){
.wf-row{flex-direction:column}
.wf-grid{grid-template-columns:1fr}
.wf-header-nav{display:none;width:100%;order:4;flex-direction:column;align-items:flex-start}
.wf-header[data-nav-open="true"] .wf-header-nav{display:flex}
.wf-nav-toggle{display:inline-flex;margin-left:auto}
.wf-header-actions{margin-left:0}
.wf-modal{padding:16px}
}
@media (prefers-reduced-motion: reduce){
.wf-button,.wf-control{transition:none !important}
.wf-spinner-ring{animation:none !important;border-right-color:currentColor;opacity:.6}
}
`;
  css.push(base);
  const visit = (node) => {
    const props = node.props;
    const cls = `.${cssId(node)}`;
    const type = node.definition.id;
    const decl = rootStyle(props, { gap: props.gap });
    let rules = "";
    if (type === "button" || type === "icon-button") {
      rules += `${cls}{${decl}}`;
    } else if (type === "link") {
      rules += `${cls}{${decl};display:inline-flex;align-items:center;gap:6px;text-decoration:underline;font-family:inherit}`;
    } else if (type === "switch") {
      rules += `${cls}{${decl};display:inline-flex;align-items:center;gap:8px;font-family:inherit;cursor:pointer}.wf-switch-track{width:38px;height:22px;border-radius:999px;background:#cbd5e1;position:relative;transition:background .15s ease}.wf-switch-thumb{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s ease}.wf-switch input{position:absolute;opacity:0;width:1px;height:1px}.wf-switch input:checked+.wf-switch-track{background:${escapeHtml(props.color ?? "#2563eb")}}.wf-switch input:checked+.wf-switch-track .wf-switch-thumb{transform:translateX(16px)}.wf-switch input:focus-visible+.wf-switch-track{outline:3px solid #93c5fd;outline-offset:2px}`;
    } else if (["text-field", "textarea", "date", "search", "select"].includes(type)) {
      rules += `${cls}{${decl}}${cls} .wf-control{background:${escapeHtml(props.background ?? "#fff")};color:${escapeHtml(props.color ?? "#0f172a")};border:${Number(props.borderWidth ?? 1)}px solid ${escapeHtml(props.borderColor ?? "#cbd5e1")};border-radius:${Number(props.radius ?? 10)}px;padding:${Number(props.paddingY ?? 10)}px ${Number(props.paddingX ?? 12)}px;font-size:${Number(props.fontSize ?? 15)}px}${cls} .wf-control[aria-invalid="true"]{border-color:#dc2626}`;
    } else if (type === "checkbox" || type === "radio") {
      rules += `${cls}{${decl};font-size:${Number(props.fontSize ?? 14)}px;color:${escapeHtml(props.color ?? "#0f172a")}}${cls} input{accent-color:${escapeHtml(props.color ?? "#2563eb")}}`;
    } else if (type === "item") {
      rules += `${cls}{${decl}}`;
    } else if (type === "list") {
      rules += `${cls}{gap:${Number(props.gap ?? 8)}px}`;
    } else if (type === "checklist") {
      rules += `${cls}{${decl}}${cls} input{accent-color:#2563eb}`;
    } else if (type === "table") {
      rules += `${cls} .wf-table{font-size:${props.compact ? 12 : 13}px}${cls} tbody tr:nth-child(even){background:${props.striped ? "#f8fafc" : "transparent"}}`;
    } else if (type === "grid") {
      rules += `${cls}{gap:${Number(props.gap ?? 12)}px}`;
    } else if (["container", "row", "column", "section", "panel"].includes(type)) {
      rules += `${cls}{${decl};gap:${Number(props.gap ?? 12)}px}`;
      if (props.direction === "row") rules += `${cls}{flex-direction:row;flex-wrap:wrap}`;
      if (props.paddingX === undefined && type === "section") rules += `${cls}{padding:24px 16px}`;
    } else if (type === "card") {
      rules += `${cls}{${decl};gap:${Number(props.gap ?? 10)}px}`;
    } else if (["header", "topbar", "bottombar", "sidebar"].includes(type)) {
      rules += `${cls}{${decl};${props.sticky ? "position:sticky;top:0;z-index:50;" : ""}}`;
      if (type === "bottombar") rules += `${cls}{position:fixed;left:0;right:0;bottom:0;z-index:50}`;
      if (type === "sidebar") rules += `${cls}{flex-direction:column;align-items:flex-start;width:240px}.wf-sidebar .wf-header-nav{flex-direction:column;align-items:flex-start}.wf-sidebar .wf-header-actions{margin-left:0}`;
    } else if (type === "footer") {
      rules += `${cls}{${decl}}`;
    } else if (type === "tabs") {
      rules += `${cls}{${decl};padding:${Number(props.paddingY ?? 8)}px ${Number(props.paddingX ?? 12)}px}`;
    } else if (type === "breadcrumb") {
      rules += `${cls}{color:${escapeHtml(props.color ?? "#475569")};font-size:${Number(props.fontSize ?? 13)}px}`;
    } else if (type === "menu-item" || type === "submenu") {
      rules += `${cls}{${decl}}${cls} a{padding:${Number(props.paddingY ?? 8)}px ${Number(props.paddingX ?? 12)}px;border-radius:${Number(props.radius ?? 8)}px;background:${escapeHtml(props.active ? (props.background && props.background !== "#ffffff" ? props.background : "#eff6ff") : "transparent")}}`;
    } else if (type === "form") {
      rules += `${cls}{${decl};gap:${Number(props.gap ?? 14)}px}`;
    } else if (type === "actions-bar") {
      rules += `${cls}{gap:${Number(props.gap ?? 10)}px}`;
    } else if (type === "text") {
      rules += `${cls}{${decl};margin:0;text-align:${escapeHtml(props.align ?? "start")}}`;
    } else if (type === "image") {
      rules += `${cls}{${decl};object-fit:${escapeHtml(props.fit ?? "cover")}}`;
    } else if (type === "badge") {
      rules += `${cls}{${decl}}`;
    } else if (type === "spinner") {
      rules += `${cls}{${decl};color:${escapeHtml(props.color ?? "#2563eb")}}${cls} .wf-spinner-ring{width:${Number(props.size ?? 24) / 1.5}px;height:${Number(props.size ?? 24) / 1.5}px}`;
    } else if (type === "progress") {
      rules += `${cls}{${decl}}${cls} .wf-progress-track{height:${Number(props.height ?? 8)}px;background:${escapeHtml(props.trackColor ?? "#e2e8f0")}}${cls} .wf-progress-bar{background:${escapeHtml(props.color ?? "#2563eb")}}`;
    } else if (type === "chart") {
      rules += `${cls}{${decl};color:${escapeHtml(props.color ?? "#2563eb")}}${cls} .wf-bar{background:${escapeHtml(props.color ?? "#2563eb")}}`;
    } else if (type === "alert" || type === "notification") {
      rules += `${cls}{${decl};border:1px solid ${escapeHtml(props.borderColor ?? "#bfdbfe")}}`;
    } else if (type === "modal") {
      rules += `${cls} .wf-modal{${decl}}`;
    }
    css.push(rules);
    css.push(effectCss(node, cls, props));
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree);
  return css.join("\n");
}

function runtimeJs(tree, ctx, options = {}) {
  const flags = collectRuntime(tree);
  const snippets = [];
  if (flags.checklist) {
    snippets.push(`
document.querySelectorAll('[data-widget-type="checklist"]').forEach(function(root){
  var counter = root.querySelector('[data-wf-counter]');
  var boxes = Array.prototype.slice.call(root.querySelectorAll('[data-wf-task]'));
  if (!counter) return;
  var format = counter.getAttribute('data-wf-format') || '{done}/{total}';
  function update(){
    var done = boxes.filter(function(box){ return box.checked; }).length;
    counter.textContent = format.replace('{done}', String(done)).replace('{total}', String(boxes.length));
    root.dispatchEvent(new CustomEvent('widget:change', { bubbles: true, detail: { done: done, total: boxes.length } }));
  }
  boxes.forEach(function(box){ box.addEventListener('change', update); });
  update();
});`);
  }
  if (flags.form) {
    snippets.push(`
document.querySelectorAll('[data-widget-type="form"]').forEach(function(form){
  var summary = form.querySelector('.wf-form-error');
  var submitting = false;
  form.addEventListener('submit', function(event){
    if (!form.checkValidity()) {
      event.preventDefault();
      if (summary) { summary.hidden = false; }
      form.classList.add('wf-form-invalid');
      var first = form.querySelector(':invalid');
      if (first && first.reportValidity) first.reportValidity();
      return;
    }
    if (submitting) { event.preventDefault(); return; }
    if (summary) summary.hidden = true;
    var handlerName = form.getAttribute('data-wf-handler');
    if (handlerName) {
      var handler = window[handlerName];
      if (typeof handler !== 'function') {
        event.preventDefault();
        if (summary) { summary.textContent = 'Action « ' + handlerName + ' » à connecter.'; summary.hidden = false; }
        return;
      }
      event.preventDefault();
      submitting = true;
      var button = form.querySelector('button[type="submit"]');
      if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
      Promise.resolve().then(function(){ return handler(new FormData(form), form); }).then(function(){
        form.dispatchEvent(new CustomEvent('widget:submit', { bubbles: true, detail: { ok: true, count: 1 } }));
      }).catch(function(error){
        if (summary) { summary.textContent = (error && error.message) || 'La soumission a échoué.'; summary.hidden = false; }
      }).finally(function(){
        submitting = false;
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
      });
      return;
    }
    submitting = true;
  });
});`);
  }
  if (flags.tabs) {
    snippets.push(`
document.querySelectorAll('[data-widget-type="tabs"]').forEach(function(root){
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
  function activate(tab, focus){
    tabs.forEach(function(item){
      var selected = item === tab;
      item.setAttribute('aria-selected', selected ? 'true' : 'false');
      item.tabIndex = selected ? 0 : -1;
      var panel = root.querySelector('#' + CSS.escape(item.getAttribute('aria-controls')));
      if (panel) panel.hidden = !selected;
    });
    if (focus) tab.focus();
    root.dispatchEvent(new CustomEvent('widget:change', { bubbles: true, detail: { value: tab.textContent } }));
  }
  tabs.forEach(function(tab, index){
    tab.addEventListener('click', function(){ activate(tab, false); });
    tab.addEventListener('keydown', function(event){
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      var next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      activate(tabs[next], true);
    });
  });
});`);
  }
  if (flags.modal) {
    snippets.push(`
document.querySelectorAll('[data-widget-type="modal"]').forEach(function(root){
  var trigger = root.querySelector('.wf-modal-trigger');
  var backdrop = root.querySelector('.wf-modal-backdrop');
  var dialog = root.querySelector('[role="dialog"]');
  var closeBtn = root.querySelector('.wf-modal-close');
  if (!trigger || !backdrop || !dialog) return;
  var lastFocus = null;
  function focusables(){ return Array.prototype.slice.call(dialog.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(function(el){ return !el.disabled && !el.hidden; }); }
  function open(){
    lastFocus = document.activeElement;
    backdrop.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    var first = focusables()[0];
    if (first) first.focus();
    root.dispatchEvent(new CustomEvent('widget:open', { bubbles: true }));
  }
  function close(){
    backdrop.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    root.dispatchEvent(new CustomEvent('widget:close', { bubbles: true }));
  }
  trigger.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', function(event){ if (event.target === backdrop) close(); });
  root.addEventListener('keydown', function(event){
    if (event.key === 'Escape' && !backdrop.hidden) { event.preventDefault(); close(); return; }
    if (event.key === 'Tab' && !backdrop.hidden) {
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
});`);
  }
  if (flags.dismiss) {
    snippets.push(`
document.querySelectorAll('.wf-alert-close').forEach(function(button){
  button.addEventListener('click', function(){
    var alert = button.closest('[data-widget-type]');
    if (alert) alert.remove();
  });
});`);
  }
  if (flags.header) {
    snippets.push(`
document.querySelectorAll('.wf-nav-toggle').forEach(function(button){
  button.addEventListener('click', function(){
    var header = button.closest('.wf-header');
    if (!header) return;
    var open = header.getAttribute('data-nav-open') === 'true';
    header.setAttribute('data-nav-open', open ? 'false' : 'true');
    button.setAttribute('aria-expanded', open ? 'false' : 'true');
  });
});`);
  }
  if (!snippets.length) return "";
  if (options.noGuard) return `(function(){\n${snippets.join("\n")}\n})();`;
  const guard = `__wfInit_${String(tree.id ?? "widget").replace(/[^a-zA-Z0-9_]/g, "_")}`;
  return `(function(){ if (window.${guard}) return; window.${guard} = true;\n${snippets.join("\n")}\n})();`;
}

function prepareTree(instance, ctx) {
  const model = ctx.resolveModel(instance.modelId);
  if (!model) throw new Error(`Modèle introuvable: ${instance.modelId}`);
  const definition = model.definition;
  const props = resolveProps(model, instance);
  const children = (instance.children ?? []).map((child) => prepareTree(child, ctx));
  return { ...instance, model, definition, props, children };
}

export function generateHtmlWidget(instance, ctx, { fragment = false, noGuard = false } = {}) {
  const tree = prepareTree(instance, ctx);
  const html = renderHtmlNode(tree, ctx);
  const css = widgetCss(tree, ctx);
  const js = runtimeJs(tree, ctx, { noGuard });
  if (fragment) {
    return {
      html,
      css,
      js,
      block: `<style data-widget-factory-style="${escapeAttr(instance.id)}">\n${css}\n</style>\n${html}${js ? `\n<script data-widget-factory-script="${escapeAttr(instance.id)}">\n${js}\n</script>` : ""}`,
    };
  }
  const doc = `<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(instance.name ?? "Widget")}</title>\n<style>\n${css}\n</style>\n</head>\n<body>\n${html}\n${js ? `<script>\n${js}\n</script>` : ""}\n</body>\n</html>`;
  return { html, css, js, document: doc, block: `<style>\n${css}\n</style>\n${html}${js ? `\n<script>\n${js}\n</script>` : ""}` };
}

function jsxStyle(props) {
  const style = {};
  const set = (key, value) => { if (value !== undefined && value !== null && value !== "" && value !== "auto" && value !== "none") style[key] = value; };
  set("width", px(props.width));
  set("height", px(props.height));
  set("minWidth", px(props.minWidth));
  set("maxWidth", px(props.maxWidth));
  set("background", props.background);
  set("color", props.color);
  if (Number(props.borderWidth ?? 0) > 0) set("border", `${Number(props.borderWidth)}px solid ${props.borderColor ?? "#e2e8f0"}`);
  if (Number(props.radius) > 0) set("borderRadius", px(props.radius));
  if (Number(props.fontSize) > 0) set("fontSize", px(props.fontSize));
  set("fontWeight", props.fontWeight);
  if (props.paddingX !== undefined || props.paddingY !== undefined) set("padding", `${Number(props.paddingY ?? 0)}px ${Number(props.paddingX ?? 0)}px`);
  if (props.gap !== undefined) set("gap", px(props.gap));
  if (props.shadow && props.shadow !== "none") style.boxShadow = { sm: "0 1px 3px rgba(15,23,42,.10)", md: "0 8px 24px rgba(15,23,42,.10)", lg: "0 18px 48px rgba(15,23,42,.16)" }[props.shadow];
  return style;
}

function jsxPropsString(style) {
  return Object.entries(style).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join(", ");
}

function tailwindClasses(type, props, effects) {
  const cls = [];
  const spacing = (n) => ({ 0: "0", 2: "0.5", 4: "1", 6: "1.5", 8: "2", 10: "2.5", 12: "3", 14: "3.5", 16: "4", 20: "5", 24: "6" }[Number(n)] ?? `[${Number(n) * 0.25}rem]`);
  const radius = (n) => (Number(n) >= 999 ? "rounded-full" : `rounded-[${Number(n ?? 12)}px]`);
  const shadow = { none: "", sm: "shadow-sm", md: "shadow-md", lg: "shadow-lg" }[props.shadow ?? "none"];
  if (props.paddingX !== undefined || props.paddingY !== undefined) cls.push(`px-${spacing(props.paddingX ?? 0)}`, `py-${spacing(props.paddingY ?? 0)}`);
  if (props.gap !== undefined) cls.push(`gap-${spacing(props.gap)}`);
  if (props.radius !== undefined) cls.push(radius(props.radius));
  if (shadow) cls.push(shadow);
  if (props.background) cls.push(`bg-[${props.background}]`);
  if (props.color) cls.push(`text-[${props.color}]`);
  if (props.borderWidth) cls.push(`border border-[${props.borderColor ?? "#e2e8f0"}]`);
  if (props.fontSize) cls.push(`text-[${Number(props.fontSize)}px]`);
  if (props.fontWeight) cls.push(`font-${props.fontWeight === "700" ? "bold" : props.fontWeight === "600" ? "semibold" : props.fontWeight === "500" ? "medium" : "normal"}`);
  if (type === "button" || type === "icon-button") cls.push("inline-flex items-center justify-center cursor-pointer");
  if (type === "row") cls.push("flex flex-wrap");
  if (type === "container" || type === "column" || type === "section" || type === "card" || type === "form" || type === "checklist") cls.push("flex flex-col");
  if (type === "grid") cls.push("grid");
  for (const effect of effects ?? []) {
    if (effect.enabled === false) continue;
    if (effect.trigger === "hover") {
      const intensity = Number(effect.intensity ?? 1.03);
      if ((effect.property ?? "transform.scale") === "transform.scale") cls.push(`hover:scale-[${intensity}]`);
      cls.push(`duration-${Math.round(Number(effect.duration ?? 160) / 50) * 50 || 150}`, "transition-transform");
    }
  }
  return cls.join(" ");
}

function renderJsxNode(node, ctx, tailwind) {
  const { definition, props, children } = node;
  const id = JSON.stringify(node.id);
  const cls = cssId(node);
  const className = (extra = "") => (tailwind ? tailwindClasses(definition.id, props, node.effects) : `${cls} ${extra}`.trim());
  const styleAttr = tailwind ? "" : ` style={{ ${jsxPropsString(jsxStyle(props))} }}`;
  const renderChildren = (slot) => children.filter((child) => !slot || (child.slot ?? "default") === slot).map((child) => renderJsxNode(child, ctx, tailwind)).join("");
  const type = definition.id;
  const aria = props.ariaLabel ? ` aria-label=${JSON.stringify(props.ariaLabel)}` : "";
  const dis = props.disabled ? " disabled" : "";
  if (type === "button" || type === "icon-button") {
    const inner = `${props.icon ? `{/* icon ${props.icon} */}` : ""}${props.text ? `<span>${escapeHtml(props.text)}</span>` : ""}`;
    return `<button type=${JSON.stringify(props.type ?? "button")} data-widget-instance=${id} className=${JSON.stringify(className("wf-button"))}${styleAttr}${aria}${dis}>${inner}</button>`;
  }
  if (type === "link") return `<a data-widget-instance=${id} className=${JSON.stringify(className("wf-link"))}${styleAttr} href=${JSON.stringify(props.href ?? "#")}${props.target === "_blank" ? ' target="_blank" rel="noopener noreferrer"' : ""}${aria}>${escapeHtml(props.text)}</a>`;
  if (type === "switch") return `<label data-widget-instance=${id} className=${JSON.stringify(className("wf-switch"))}${styleAttr}><input type="checkbox" role="switch" defaultChecked={${Boolean(props.checked)}}${dis}${aria} /><span>${escapeHtml(props.label)}</span></label>`;
  if (["text-field", "date", "search"].includes(type)) return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-field"))}${styleAttr}><label htmlFor=${JSON.stringify(`${cls}-input`)}>${escapeHtml(props.label)}</label><input id=${JSON.stringify(`${cls}-input`)} name=${JSON.stringify(props.name ?? "field")} type=${JSON.stringify(type === "date" ? "date" : type === "search" ? "search" : props.inputType ?? "text")} defaultValue=${JSON.stringify(props.value ?? "")} placeholder=${JSON.stringify(props.placeholder ?? "")}${props.required ? " required" : ""}${dis}${aria} className="wf-control" />${props.error ? `<p role="alert" className="wf-error">${escapeHtml(props.error)}</p>` : ""}</div>`;
  if (type === "textarea") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-field"))}${styleAttr}><label htmlFor=${JSON.stringify(`${cls}-input`)}>${escapeHtml(props.label)}</label><textarea id=${JSON.stringify(`${cls}-input`)} name=${JSON.stringify(props.name ?? "message")} defaultValue=${JSON.stringify(props.value ?? "")} rows={${Number(props.rows ?? 4)}}${props.required ? " required" : ""}${dis}${aria} className="wf-control" /></div>`;
  if (type === "select") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-field"))}${styleAttr}><label htmlFor=${JSON.stringify(`${cls}-input`)}>${escapeHtml(props.label)}</label><select id=${JSON.stringify(`${cls}-input`)} name=${JSON.stringify(props.name ?? "selection")} defaultValue=${JSON.stringify(props.value ?? "")}${props.required ? " required" : ""}${dis}${aria} className="wf-control">${(props.options ?? []).map((option) => `<option value=${JSON.stringify(option.value)}>${escapeHtml(option.label)}</option>`).join("")}</select></div>`;
  if (type === "checkbox" || type === "radio") return `<label data-widget-instance=${id} className=${JSON.stringify(className("wf-check"))}${styleAttr}><input type=${JSON.stringify(type)} name=${JSON.stringify(type === "radio" ? props.group ?? props.name ?? "choix" : props.name ?? "consent")} value=${JSON.stringify(props.value ?? "yes")} defaultChecked={${Boolean(props.checked)}}${dis}${aria} /><span>${escapeHtml(props.label)}</span></label>`;
  if (type === "item") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-item"))}${styleAttr}><div><div className="wf-item-title">${escapeHtml(props.title)}</div>${props.description ? `<div className="wf-item-desc">${escapeHtml(props.description)}</div>` : ""}${renderChildren("default")}</div></div>`;
  if (type === "list") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-list"))}${styleAttr}${aria}>${renderChildren("default")}</div>`;
  if (type === "checklist") {
    const tasks = props.tasks ?? [];
    return `<ChecklistWidget instanceId=${id} title=${JSON.stringify(props.title ?? "Tâches")} tasks={${JSON.stringify(tasks)}} showCounter={${Boolean(props.showCounter)}} format=${JSON.stringify(props.counterFormat ?? "{done}/{total}")} className=${JSON.stringify(className("wf-checklist"))}${styleAttr} />`;
  }
  if (type === "table") {
    const columns = props.columns ?? [];
    return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-table-wrap"))}${styleAttr}><table className="wf-table"><caption>${escapeHtml(props.caption ?? "Tableau")}</caption><thead><tr>${columns.map((column) => `<th scope="col">${escapeHtml(column.label ?? column.value)}</th>`).join("")}</tr></thead><tbody>${(props.rows ?? []).map((row) => `<tr>${columns.map((column) => `<td>${escapeHtml(row[column.value] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  if (type === "grid") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-grid"))}${tailwind ? ` style={{ gridTemplateColumns: "repeat(${Number(props.columns ?? 2)}, minmax(0, 1fr))" }}` : styleAttr}${aria}>${renderChildren("default")}</div>`;
  if (["container", "row", "column", "section", "panel"].includes(type)) return `<div data-widget-instance=${id} className=${JSON.stringify(className(`wf-container wf-${type}`))}${styleAttr}${aria}>${renderChildren("default")}</div>`;
  if (type === "card") return `<article data-widget-instance=${id} className=${JSON.stringify(className("wf-card"))}${styleAttr}${aria}>${props.title ? `<header className="wf-card-head"><h3>${escapeHtml(props.title)}</h3>${props.subtitle ? `<p>${escapeHtml(props.subtitle)}</p>` : ""}</header>` : ""}<div className="wf-card-body">${renderChildren("default")}</div>${renderChildren("footer")}</article>`;
  if (["header", "topbar", "bottombar", "sidebar"].includes(type)) return `<header data-widget-instance=${id} className=${JSON.stringify(className(`wf-header wf-${type}`))}${styleAttr}${aria}><div className="wf-header-brand">${renderChildren("brand") || `<span>${escapeHtml(props.brand ?? "")}</span>`}</div><nav className="wf-header-nav" aria-label="Navigation principale">${(props.navItems ?? []).map((entry) => `<a href=${JSON.stringify(entry.value ?? "#")}>${escapeHtml(entry.label ?? entry)}</a>`).join("")}${renderChildren("nav")}</nav><div className="wf-header-actions">${renderChildren("actions")}${props.showProfile ? `<span className="wf-profile">${escapeHtml(props.profileName ?? "Mon compte")}</span>` : ""}</div></header>`;
  if (type === "footer") return `<footer data-widget-instance=${id} className=${JSON.stringify(className("wf-footer"))}${styleAttr}>${renderChildren("default")}<p>${escapeHtml(props.text ?? "")}</p></footer>`;
  if (type === "tabs") return `<TabsWidget instanceId=${id} tabs={${JSON.stringify(props.tabs ?? [])}} active=${JSON.stringify(String(props.active ?? props.tabs?.[0]?.value ?? ""))} className=${JSON.stringify(className("wf-tabs"))}${styleAttr} />`;
  if (type === "breadcrumb") return `<nav data-widget-instance=${id} className=${JSON.stringify(className("wf-breadcrumb"))}${styleAttr} aria-label="Fil d'Ariane"><ol>${(props.items ?? []).map((entry) => `<li>${escapeHtml(entry.label)}</li>`).join("")}</ol></nav>`;
  if (type === "menu-item" || type === "submenu") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-menu-item"))}${styleAttr}><a href=${JSON.stringify(props.href ?? "#")}>${escapeHtml(props.label)}</a>${renderChildren("default")}</div>`;
  if (type === "form") return `<form data-widget-instance=${id} className=${JSON.stringify(className("wf-form"))}${styleAttr} onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; if (!form.checkValidity()) { form.reportValidity(); return; } if (form.dataset.submitting === "true") return; form.dataset.submitting = "true"; ${props.action && /^[A-Za-z_$][\w$]*$/.test(props.action) ? `Promise.resolve().then(() => (window as any)[${JSON.stringify(props.action)}]?.(new FormData(form), form)).catch((error) => { console.error(error); }).finally(() => { form.dataset.submitting = "false"; });` : "form.dataset.submitting = \"false\";"} }}${aria}><h3>${escapeHtml(props.title ?? "Formulaire")}</h3><div className="wf-form-fields">${renderChildren("fields") || renderChildren("default")}</div><div className="wf-form-actions">${renderChildren("actions") || `<button type="submit" className="wf-button wf-submit">${escapeHtml(props.submitLabel ?? "Envoyer")}</button>`}</div></form>`;
  if (type === "field-group") return `<fieldset data-widget-instance=${id} className=${JSON.stringify(className("wf-field-group"))}${styleAttr}><legend>${escapeHtml(props.legend ?? "")}</legend>${renderChildren("default")}</fieldset>`;
  if (type === "actions-bar") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-actions-bar"))}${styleAttr}>${renderChildren("default")}</div>`;
  if (type === "text") return `<p data-widget-instance=${id} className=${JSON.stringify(className("wf-text"))}${styleAttr}>${escapeHtml(props.text ?? "")}</p>`;
  if (type === "image") return `<img data-widget-instance=${id} className=${JSON.stringify(className("wf-image"))}${styleAttr} src=${JSON.stringify(props.src ?? "")} alt=${JSON.stringify(props.alt ?? "")} />`;
  if (type === "badge") return `<span data-widget-instance=${id} className=${JSON.stringify(className("wf-badge"))}${styleAttr}>${escapeHtml(props.text ?? "")}</span>`;
  if (type === "spinner") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-spinner"))}${styleAttr} role="status"><span className="wf-spinner-ring" aria-hidden="true" /><span>${escapeHtml(props.label ?? "Chargement…")}</span></div>`;
  if (type === "progress") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-progress"))}${styleAttr}><div className="wf-progress-head"><span>${escapeHtml(props.label ?? "Progression")}</span>${props.showValue ? `<span>${Math.round((Number(props.value ?? 0) / Math.max(1, Number(props.max ?? 100))) * 100)}%</span>` : ""}</div><div className="wf-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={${Number(props.max ?? 100)}} aria-valuenow={${Number(props.value ?? 0)}}><div className="wf-progress-bar" style={{ width: "${Math.round((Number(props.value ?? 0) / Math.max(1, Number(props.max ?? 100))) * 100)}%" }} /></div></div>`;
  if (type === "chart") return `<figure data-widget-instance=${id} className=${JSON.stringify(className("wf-chart"))}${styleAttr}><figcaption>${escapeHtml(props.title ?? "Graphique")}</figcaption><div className="wf-bars">${(props.data ?? []).map((entry) => { const max = Math.max(1, ...(props.data ?? []).map((item) => Number(item.value ?? item) || 0)); return `<div className="wf-bar-col"><span className="wf-bar" style={{ height: "${Math.round(((Number(entry.value ?? entry) || 0) / max) * 100)}%" }} /><span className="wf-bar-label">${escapeHtml(entry.label ?? entry.value)}</span></div>`; }).join("")}</div></figure>`;
  if (type === "alert" || type === "notification") return `<div data-widget-instance=${id} className=${JSON.stringify(className("wf-alert"))}${styleAttr} role="status"><strong>${escapeHtml(props.title ?? "")}</strong><p>${escapeHtml(props.text ?? "")}</p></div>`;
  if (type === "modal") return `<ModalWidget instanceId=${id} title=${JSON.stringify(props.title ?? "")} text=${JSON.stringify(props.text ?? "")} triggerLabel=${JSON.stringify(props.triggerLabel ?? "Ouvrir")} closeLabel=${JSON.stringify(props.closeLabel ?? "Fermer")} className=${JSON.stringify(className("wf-modal-widget"))}${styleAttr}>${renderChildren("default")}</ModalWidget>`;
  return `<div data-widget-instance=${id} className=${JSON.stringify(className(""))}${styleAttr}>${renderChildren("default")}</div>`;
}

function reactHelpers(includeCss) {
  return `
${includeCss ? `import "./Widget.css";\n` : ""}import { useId, useRef, useState } from "react";

function ChecklistWidget({ instanceId, title, tasks, showCounter, format, className, style }) {
  const [done, setDone] = useState(() => new Set(tasks.filter((task) => task.done).map((task) => task.id)));
  const toggle = (id) => setDone((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  return (
    <section data-widget-instance={instanceId} className={className} style={style}>
      <div className="wf-checklist-head"><h3>{title}</h3>{showCounter && <span className="wf-counter" aria-live="polite">{format.replace("{done}", String(done.size)).replace("{total}", String(tasks.length))}</span>}</div>
      <div className="wf-tasks">{tasks.map((task) => <label key={task.id} className="wf-check"><input type="checkbox" checked={done.has(task.id)} onChange={() => toggle(task.id)} /><span>{task.label}</span></label>)}</div>
    </section>
  );
}

function TabsWidget({ instanceId, tabs, active: initial, className, style }) {
  const [active, setActive] = useState(initial);
  return (
    <div data-widget-instance={instanceId} className={className} style={style}>
      <div className="wf-tablist" role="tablist">{tabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={active === tab.value} onClick={() => setActive(tab.value)}>{tab.label}</button>)}</div>
      {tabs.map((tab) => <div key={tab.value} role="tabpanel" hidden={active !== tab.value}>{tab.label}</div>)}
    </div>
  );
}

function ModalWidget({ instanceId, title, text, triggerLabel, closeLabel, className, style, children }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const close = () => { setOpen(false); triggerRef.current?.focus(); };
  return (
    <div data-widget-instance={instanceId} className={className} style={style}>
      <button ref={triggerRef} type="button" className="wf-button wf-modal-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>{triggerLabel}</button>
      {open && <div className="wf-modal-backdrop" onKeyDown={(event) => { if (event.key === "Escape") close(); }}><div className="wf-modal" role="dialog" aria-modal="true"><h3>{title}</h3><p>{text}</p>{children}<div className="wf-modal-actions"><button type="button" className="wf-button wf-modal-close" onClick={close}>{closeLabel}</button></div></div></div>}
    </div>
  );
}
`;
}

export function generateReactWidget(instance, ctx, { tailwind = false } = {}) {
  const tree = prepareTree(instance, ctx);
  const componentName = `${String(instance.name ?? instance.model?.name ?? "Widget").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, " ").trim().split(/\s+/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("") || "Widget"}${tailwind ? "Tailwind" : ""}`;
  const jsx = renderJsxNode(tree, ctx, tailwind);
  const css = tailwind ? "" : widgetCss(tree, ctx);
  const warnings = [];
  if (tailwind) {
    const visit = (node) => {
      if (node.definition.id === "chart" && node.props.chartType === "line") warnings.push("Graphique en courbe: l'adaptateur Tailwind rend des barres.");
      if (node.definition.id === "icon-button" && !node.props.icon) warnings.push("Bouton icône sans icône: libellé accessible seul.");
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  }
  const code = `${reactHelpers(!tailwind)}\nexport default function ${componentName}() {\n  return (\n    ${jsx}\n  );\n}\n`;
  const files = [{ name: `${componentName}.jsx`, language: "jsx", content: code }];
  if (!tailwind) files.push({ name: "Widget.css", language: "css", content: css });
  return { target: tailwind ? "tailwind" : "react", files, warnings };
}

function dartEscape(value) {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/\$/g, "\\$");
}

function dartColor(hex, fallback = "0xFF2563EB") {
  const raw = String(hex ?? "").replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return `Color(0x${fallback})`;
  return `Color(0xFF${raw.toUpperCase()})`;
}

function renderDartNode(node, ctx) {
  const { definition, props, children } = node;
  const type = definition.id;
  const childCode = (slot) => children.filter((child) => !slot || (child.slot ?? "default") === slot).map((child) => renderDartNode(child, ctx)).join(", ");
  const pad = `EdgeInsets.symmetric(horizontal: ${Number(props.paddingX ?? 12)}, vertical: ${Number(props.paddingY ?? 8)})`;
  if (type === "button" || type === "icon-button") {
    return `ElevatedButton(onPressed: ${props.disabled ? "null" : "() {}"}, style: ElevatedButton.styleFrom(backgroundColor: ${dartColor(props.background, "0xFF2563EB")}, foregroundColor: ${dartColor(props.color, "0xFFFFFFFF")}, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(${Number(props.radius ?? 12)})), padding: ${pad}), child: Text('${dartEscape(props.text || props.ariaLabel || "Action")}'))`;
  }
  if (type === "link") return `TextButton(onPressed: () {}, child: Text('${dartEscape(props.text)}'))`;
  if (type === "switch") return `SwitchListTile(value: ${Boolean(props.checked)}, onChanged: ${props.disabled ? "null" : "(_) {}"}, title: Text('${dartEscape(props.label)}'))`;
  if (["text-field", "date", "search"].includes(type)) {
    return `TextFormField(initialValue: '${dartEscape(props.value)}', decoration: InputDecoration(labelText: '${dartEscape(props.label)}', hintText: '${dartEscape(props.placeholder)}', errorText: ${props.error ? `'${dartEscape(props.error)}'` : "null"}, border: OutlineInputBorder(borderRadius: BorderRadius.circular(${Number(props.radius ?? 10)}))), validator: ${props.required ? "(value) => (value == null || value.isEmpty) ? 'Champ obligatoire' : null" : "null"})`;
  }
  if (type === "textarea") return `TextFormField(maxLines: ${Number(props.rows ?? 4)}, initialValue: '${dartEscape(props.value)}', decoration: InputDecoration(labelText: '${dartEscape(props.label)}', border: const OutlineInputBorder()))`;
  if (type === "select") return `DropdownButtonFormField<String>(initialValue: ${JSON.stringify(String(props.value ?? props.options?.[0]?.value ?? ""))}, items: [${(props.options ?? []).map((option) => `DropdownMenuItem(value: ${JSON.stringify(String(option.value))}, child: Text('${dartEscape(option.label)}'))`).join(", ")}], onChanged: (value) {}, decoration: InputDecoration(labelText: '${dartEscape(props.label)}'))`;
  if (type === "checkbox" || type === "radio") return `${type === "radio" ? "RadioListTile<bool>" : "CheckboxListTile"}(value: ${Boolean(props.checked)}, onChanged: ${props.disabled ? "null" : "(_) {}"}, title: Text('${dartEscape(props.label)}'))`;
  if (type === "item") return `ListTile(title: Text('${dartEscape(props.title)}'), subtitle: ${props.description ? `Text('${dartEscape(props.description)}')` : "null"})`;
  if (type === "list") return `Column(mainAxisSize: MainAxisSize.min, children: [${childCode("default")}])`;
  if (type === "checklist") return `_ChecklistWidget(title: '${dartEscape(props.title ?? "Tâches")}', tasks: const [${(props.tasks ?? []).map((task) => `MapEntry('${dartEscape(task.id)}', '${dartEscape(task.label)}')`).join(", ")}])`;
  if (type === "table") return `SingleChildScrollView(scrollDirection: Axis.horizontal, child: DataTable(columns: [${(props.columns ?? []).map((column) => `DataColumn(label: Text('${dartEscape(column.label ?? column.value)}'))`).join(", ")}], rows: [${(props.rows ?? []).map((row) => `DataRow(cells: [${(props.columns ?? []).map((column) => `DataCell(Text('${dartEscape(row[column.value] ?? "")}'))`).join(", ")}])`).join(", ")}]))`;
  if (type === "grid") return `GridView.count(crossAxisCount: ${Number(props.columns ?? 2)}, shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), children: [${childCode("default")}])`;
  if (["container", "row", "column", "section", "panel", "card", "form", "field-group", "actions-bar"].includes(type)) {
    const dir = props.direction === "row" || type === "row" || type === "actions-bar" ? "Row" : "Column";
    const heading = (type === "card" || type === "panel") && props.title ? `Text('${dartEscape(props.title)}', style: Theme.of(context).textTheme.titleMedium), ` : type === "form" ? `Text('${dartEscape(props.title ?? "Formulaire")}', style: Theme.of(context).textTheme.titleLarge), ` : "";
    const wrap = type === "form" ? `Form(key: _formKey, child: ` : "";
    const close = type === "form" ? ")" : "";
    const body = `${dir}(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [${heading}${childCode("fields") || childCode("default")}${type === "form" ? `${childCode("actions") || `ElevatedButton(onPressed: _submit, child: Text('${dartEscape(props.submitLabel ?? "Envoyer")}'))`}` : ""}])`;
    return `${wrap}Container(padding: ${pad}, decoration: BoxDecoration(color: ${dartColor(props.background, "0xFFFFFFFF")}, borderRadius: BorderRadius.circular(${Number(props.radius ?? 12)}), border: ${Number(props.borderWidth ?? 0) > 0 ? `Border.all(color: ${dartColor(props.borderColor, 0xFFE2E8F0)}, width: ${Number(props.borderWidth)})` : "null"}), child: ${body})${close}`;
  }
  if (["header", "topbar", "bottombar", "sidebar"].includes(type)) return `Wrap(spacing: 12, crossAxisAlignment: WrapCrossAlignment.center, children: [Text('${dartEscape(props.brand)}', style: Theme.of(context).textTheme.titleMedium), ${(props.navItems ?? []).map((entry) => `TextButton(onPressed: () {}, child: Text('${dartEscape(entry.label)}'))`).join(", ")}, ${childCode("actions")}])`;
  if (type === "footer") return `Text('${dartEscape(props.text)}')`;
  if (type === "tabs") return `DefaultTabController(length: ${Math.max(1, (props.tabs ?? []).length)}, child: Column(mainAxisSize: MainAxisSize.min, children: [TabBar(tabs: [${(props.tabs ?? []).map((tab) => `Tab(text: '${dartEscape(tab.label)}')`).join(", ")}]), const SizedBox(height: 12), SizedBox(height: 80, child: TabBarView(children: [${(props.tabs ?? []).map((tab) => `Center(child: Text('${dartEscape(tab.label)}'))`).join(", ")}]))]))`;
  if (type === "breadcrumb") return `Wrap(spacing: 6, children: [${(props.items ?? []).map((entry) => `Text('${dartEscape(entry.label)}')`).join(", ")}])`;
  if (type === "menu-item" || type === "submenu") return `ListTile(title: Text('${dartEscape(props.label)}'), onTap: () {})`;
  if (type === "text") return `Text('${dartEscape(props.text)}', style: TextStyle(color: ${dartColor(props.color, "0xFF0F172A")}, fontSize: ${Number(props.fontSize ?? 15)}, fontWeight: FontWeight.w${String(props.fontWeight ?? "400")}))`;
  if (type === "image") return props.src ? `Image.network('${dartEscape(props.src)}', height: ${Number(props.height) > 0 ? Number(props.height) : 120}, fit: BoxFit.${props.fit ?? "cover"}, errorBuilder: (context, error, stack) => const Icon(Icons.image_not_supported))` : `const Icon(Icons.image_not_supported)`;
  if (type === "badge") return `Chip(label: Text('${dartEscape(props.text)}'), backgroundColor: ${dartColor(props.background, "0xFFDBEAFE")})`;
  if (type === "spinner") return `Row(mainAxisSize: MainAxisSize.min, children: [const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)), const SizedBox(width: 8), Text('${dartEscape(props.label)}')])`;
  if (type === "progress") return `LinearProgressIndicator(value: ${Math.max(0, Math.min(1, Number(props.value ?? 0) / Math.max(1, Number(props.max ?? 100))))})`;
  if (type === "chart") return `SizedBox(height: ${Number(props.height ?? 180)}, child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [${(props.data ?? []).map((entry) => `Expanded(child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [Container(height: ${Math.max(2, Math.round(((Number(entry.value ?? entry) || 0) / Math.max(1, ...(props.data ?? []).map((item) => Number(item.value ?? item) || 0))) * 120))}.0, color: ${dartColor(props.color, "0xFF2563EB")}), Text('${dartEscape(entry.label ?? entry.value)}')]))`).join(", ")}]))`;
  if (type === "alert" || type === "notification") return `Card(child: Padding(padding: ${pad}, child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${dartEscape(props.title)}', style: const TextStyle(fontWeight: FontWeight.bold)), Text('${dartEscape(props.text)}')])))`;
  if (type === "modal") return `ElevatedButton(onPressed: () => showDialog<void>(context: context, builder: (context) => AlertDialog(title: Text('${dartEscape(props.title)}'), content: Text('${dartEscape(props.text)}'), actions: [TextButton(onPressed: () => Navigator.pop(context), child: Text('${dartEscape(props.closeLabel ?? "Fermer")}'))])), child: Text('${dartEscape(props.triggerLabel ?? "Ouvrir")}'))`;
  return `Column(mainAxisSize: MainAxisSize.min, children: [${childCode("default")}])`;
}

export function generateFlutterWidget(instance, ctx) {
  const tree = prepareTree(instance, ctx);
  const rawName = String(instance.name ?? instance.model?.name ?? "Widget").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, " ").trim().split(/\s+/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("") || "Widget";
  const className = `${rawName}Widget`;
  const body = renderDartNode(tree, ctx);
  const warnings = [];
  const visit = (node) => {
    if (node.definition.id === "icon-button") warnings.push("Icône personnalisée non mappée vers un IconData Flutter: icône générique utilisée.");
    if (node.definition.id === "chart" && node.props.chartType === "line") warnings.push("Graphique en courbe: l'adaptateur Flutter rend des barres.");
    if (node.definition.id === "form" && node.props.action) warnings.push("Action de formulaire à connecter manuellement côté Flutter.");
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree);
  const code = `import 'package:flutter/material.dart';

class ${className} extends StatefulWidget {
  const ${className}({super.key});

  @override
  State<${className}> createState() => _${className}State();
}

class _${className}State extends State<${className}> {
  final _formKey = GlobalKey<FormState>();
  void _submit() {}

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: ${body},
        ),
      ),
    );
  }
}

class _ChecklistWidget extends StatefulWidget {
  const _ChecklistWidget({required this.title, required this.tasks});
  final String title;
  final List<MapEntry<String, String>> tasks;

  @override
  State<_ChecklistWidget> createState() => _ChecklistWidgetState();
}

class _ChecklistWidgetState extends State<_ChecklistWidget> {
  final Set<String> _done = <String>{};

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(widget.title, style: Theme.of(context).textTheme.titleMedium),
          Text('\${_done.length}/\${widget.tasks.length}'),
        ]),
        for (final task in widget.tasks)
          CheckboxListTile(
            value: _done.contains(task.key),
            onChanged: (value) => setState(() => value == true ? _done.add(task.key) : _done.remove(task.key)),
            title: Text(task.value),
            controlAffinity: ListTileControlAffinity.leading,
          ),
      ],
    );
  }
}
`;
  return { target: "flutter", files: [{ name: `${rawName.toLowerCase()}_widget.dart`, language: "dart", content: code }], warnings };
}

export function generateWidget(instance, options = {}) {
  const target = options.target ?? "html";
  const ctx = { resolveModel: options.resolveModel };
  if (!ctx.resolveModel) throw new Error("Résolveur de modèles requis");
  if (target === "html") {
    const result = generateHtmlWidget(instance, ctx, { fragment: Boolean(options.fragment), noGuard: Boolean(options.noGuard) });
    return {
      target: "html",
      files: [
        { name: "widget.html", language: "html", content: result.document ?? result.html },
        { name: "widget.css", language: "css", content: result.css },
        { name: "widget.js", language: "javascript", content: result.js },
      ],
      html: result.html,
      css: result.css,
      js: result.js,
      block: result.block,
      document: result.document ?? null,
      warnings: [],
    };
  }
  if (target === "react") return generateReactWidget(instance, ctx, { tailwind: false });
  if (target === "tailwind") return generateReactWidget(instance, ctx, { tailwind: true });
  if (target === "flutter") return generateFlutterWidget(instance, ctx);
  throw new Error(`Cible d'export inconnue: ${target}`);
}
