import crypto from "node:crypto";
import { createWidgetRegistry, resolveProps, sanitizePropsForStorage } from "./registry.mjs";
import { generateWidget } from "./codegen.mjs";
import { analyzeTarget, applyPlacementInsertion, undoPlacementInsertion } from "./placement.mjs";

const nowIso = () => new Date().toISOString();
const selectionContext = (selection) => selection?.context ?? selection?.primary ?? selection;
const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

const COLOR_WORDS = [
  ["bleu", "#2563eb"],
  ["rouge", "#dc2626"],
  ["vert", "#16a34a"],
  ["orange", "#ea580c"],
  ["jaune", "#ca8a04"],
  ["violet", "#7c3aed"],
  ["gris", "#64748b"],
  ["noir", "#0f172a"],
];

const NUMBER_WORDS = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 };

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function quotedText(text) {
  const match = String(text ?? "").match(/[«"“]([^»"”]{1,120})[»"”]/);
  return match ? match[1].trim() : null;
}

function detectColor(text, fallback) {
  const normalized = normalizeText(text);
  for (const [word, color] of COLOR_WORDS) {
    if (new RegExp(`\\b${word}\\b`).test(normalized)) return color;
  }
  return fallback;
}

function detectEffect(text) {
  const normalized = normalizeText(text);
  if (!/zoom|survol|hover|effet/.test(normalized)) return null;
  const percent = normalized.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const duration = normalized.match(/(\d+)\s*ms/);
  const scale = percent ? 1 + Number(percent[1].replace(",", ".")) / 100 : 1.03;
  return {
    id: "effect-hover-zoom",
    enabled: true,
    trigger: /focus/.test(normalized) ? "focus" : /chargement|apparition|load/.test(normalized) ? "load" : "hover",
    property: "transform.scale",
    effect: "zoom",
    intensity: Number(scale.toFixed(3)),
    duration: duration ? Number(duration[1]) : 160,
    delay: 0,
    easing: "ease-out",
    repeat: "1",
    returnToInitial: true,
  };
}

function parseTaskCount(text) {
  const normalized = normalizeText(text);
  const targeted = normalized.match(/\b(\d+|un|une|deux|trois|quatre|cinq|six|sept|huit)\s+(?:taches?|elements?|items?)\b/);
  if (targeted) return NUMBER_WORDS[targeted[1]] ?? Number(targeted[1]);
  const digits = normalized.match(/\b(\d+)\b/);
  if (digits && Number(digits[1]) >= 1 && Number(digits[1]) <= 20) return Number(digits[1]);
  for (const [word, count] of Object.entries(NUMBER_WORDS)) {
    if (word !== "un" && word !== "une" && new RegExp(`\\b${word}\\b`).test(normalized)) return count;
  }
  return 3;
}

export function validateEffect(effect) {
  const issues = [];
  if (!effect || typeof effect !== "object") return ["Effet invalide"];
  const triggers = ["hover", "focus", "press", "load"];
  const properties = ["transform.scale", "transform.translateY", "opacity", "background"];
  const easings = ["ease", "ease-out", "ease-in", "ease-in-out", "linear", "spring"];
  if (!triggers.includes(effect.trigger)) issues.push(`Déclencheur invalide: ${effect.trigger}`);
  if (!properties.includes(effect.property)) issues.push(`Propriété invalide: ${effect.property}`);
  if (effect.easing && !easings.includes(effect.easing)) issues.push(`Courbe invalide: ${effect.easing}`);
  const duration = Number(effect.duration);
  if (!Number.isFinite(duration) || duration < 0 || duration > 5000) issues.push("Durée attendue entre 0 et 5000 ms");
  const delay = Number(effect.delay ?? 0);
  if (!Number.isFinite(delay) || delay < 0 || delay > 5000) issues.push("Délai attendu entre 0 et 5000 ms");
  const intensity = Number(effect.intensity);
  if (!Number.isFinite(intensity) || intensity <= 0 || intensity > 10) issues.push("Intensité invalide");
  if (!["1", "infinite", 1, "once"].includes(effect.repeat ?? "1")) issues.push("Répétition invalide");
  return issues;
}

export function createWidgetFactory({ registry = createWidgetRegistry(), storage = null, idFactory = null, projectRoot = "" } = {}) {
  let currentProjectRoot = projectRoot;
  const nextId = idFactory ?? ((prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`);
  let loaded = false;
  const state = {
    models: [],
    instances: [],
    presets: [],
    placements: [],
    history: [],
  };

  function hydrate() {
    if (loaded) return;
    loaded = true;
    if (!storage) return;
    state.models = storage.listWidgetModels?.() ?? [];
    state.instances = storage.listWidgetInstances?.() ?? [];
    state.presets = storage.listWidgetPresets?.() ?? [];
    state.placements = storage.listWidgetPlacements?.() ?? [];
    state.history = storage.listWidgetHistory?.(100) ?? [];
  }

  function record(action, payload = {}) {
    hydrate();
    const entry = { id: nextId("hist"), action, payload: clone(payload), createdAt: nowIso() };
    state.history.unshift(entry);
    state.history = state.history.slice(0, 200);
    storage?.addWidgetHistory?.({ action, payload: entry.payload });
    return entry;
  }

  function enrichModel(model) {
    if (!model) return null;
    const definition = registry.get(model.widgetType);
    return { ...model, definition };
  }

  function getModel(modelId) {
    hydrate();
    const model = state.models.find((entry) => entry.id === modelId);
    if (!model) return null;
    const enriched = enrichModel(model);
    if (!enriched.definition) return null;
    return enriched;
  }

  function listModels() {
    hydrate();
    return state.models.map(enrichModel).filter((model) => model.definition);
  }

  function saveModelRecord(model) {
    hydrate();
    const index = state.models.findIndex((entry) => entry.id === model.id);
    if (index === -1) state.models.push(model);
    else state.models[index] = model;
    storage?.saveWidgetModel?.(model);
    return model;
  }

  function createModel({ widgetType, name, description = "", defaultProps = {}, variants = null, id = null, version = 1 } = {}) {
    hydrate();
    const definition = registry.get(widgetType);
    if (!definition) throw new Error(`Type de widget inconnu: ${widgetType}`);
    const ts = nowIso();
    const model = {
      id: id ?? nextId("model"),
      name: String(name ?? definition.name).trim() || definition.name,
      family: definition.family,
      widgetType,
      description: description || definition.description || "",
      version: Number(version) || 1,
      defaultProps: sanitizePropsForStorage({ ...definition.defaultProps, ...defaultProps }),
      variants: variants ? clone(variants) : clone(definition.variants),
      defaultVariant: variants ? Object.keys(variants)[0] : definition.defaultVariant,
      createdAt: ts,
      updatedAt: ts,
    };
    saveModelRecord(model);
    return enrichModel(model);
  }

  function updateModel(modelId, patch = {}, { bumpVersion = true } = {}) {
    hydrate();
    const model = state.models.find((entry) => entry.id === modelId);
    if (!model) throw new Error(`Modèle introuvable: ${modelId}`);
    const definition = registry.get(model.widgetType);
    if (!definition) throw new Error(`Type de widget inconnu: ${model.widgetType}`);
    const next = {
      ...model,
      name: patch.name !== undefined ? String(patch.name).trim() || model.name : model.name,
      description: patch.description !== undefined ? String(patch.description) : model.description,
      defaultProps: patch.defaultProps ? sanitizePropsForStorage({ ...model.defaultProps, ...patch.defaultProps }) : model.defaultProps,
      variants: patch.variants ? clone(patch.variants) : model.variants,
      defaultVariant: patch.defaultVariant ?? model.defaultVariant,
      version: bumpVersion ? Number(model.version) + 1 : Number(model.version),
      updatedAt: nowIso(),
    };
    if (!next.variants[next.defaultVariant]) throw new Error("Variante par défaut absente");
    saveModelRecord(next);
    record("model:update", { modelId, version: next.version, name: next.name });
    return enrichModel(next);
  }

  function deleteModel(modelId, { force = false } = {}) {
    hydrate();
    const affected = instancesUsingModel(modelId);
    if (affected.length && !force) throw new Error(`Modèle utilisé par ${affected.length} instance(s)`);
    if (affected.length && force) {
      for (const entry of affected) removeInstanceRecord(entry.id);
    }
    state.models = state.models.filter((entry) => entry.id !== modelId);
    storage?.deleteWidgetModel?.(modelId);
    record("model:delete", { modelId });
    return { ok: true, removedInstances: affected.length };
  }

  function validateInstance(instance, model, definition) {
    const issues = [];
    const props = resolveProps(model, instance);
    for (const prop of definition.props) {
      const value = props[prop.key];
      if (prop.required && (value === undefined || value === null || String(value).trim() === "")) {
        issues.push(`${prop.label} est obligatoire`);
      }
      if (prop.type === "select" && Array.isArray(prop.options) && value !== undefined && value !== "" && !prop.options.includes(value)) {
        issues.push(`${prop.label}: valeur non autorisée « ${value} »`);
      }
      if (prop.type === "number" && value !== "" && value !== undefined && !Number.isFinite(Number(value))) {
        issues.push(`${prop.label}: nombre attendu`);
      }
      if (prop.min !== undefined && value !== "" && Number(value) < prop.min) issues.push(`${prop.label}: minimum ${prop.min}`);
      if (prop.max !== undefined && value !== "" && Number(value) > prop.max) issues.push(`${prop.label}: maximum ${prop.max}`);
    }
    if (definition.id === "image" && !String(props.alt ?? "").trim()) issues.push("Texte alternatif obligatoire pour une image");
    if (definition.id === "icon-button" && !String(props.ariaLabel ?? "").trim()) issues.push("Libellé accessible obligatoire pour un bouton icône");
    for (const effect of instance.effects ?? []) {
      for (const issue of validateEffect(effect)) issues.push(`Effet: ${issue}`);
    }
    for (const child of instance.children ?? []) {
      const childModel = getModel(child.modelId);
      if (!childModel) {
        issues.push(`Modèle enfant introuvable: ${child.modelId}`);
        continue;
      }
      if (definition.allowedChildren && !definition.allowedChildren.includes(childModel.widgetType)) {
        issues.push(`Enfant ${childModel.widgetType} non autorisé dans ${definition.id}`);
      }
      const slotId = child.slot ?? "default";
      if (definition.slots?.length && !definition.slots.some((slot) => slot.id === slotId)) {
        issues.push(`Emplacement inconnu: ${slotId}`);
      }
      issues.push(...validateInstance(child, childModel, childModel.definition).map((issue) => `${childModel.name}: ${issue}`));
    }
    return issues;
  }

  function defaultEvents(definition) {
    return clone(definition.defaultEvents ?? definition.events.map((event) => ({
      event: event.id,
      enabled: Boolean(event.defaultEnabled),
      condition: "",
      action: { id: "unconnected", label: "Action à connecter", kind: "business", status: "unconnected" },
      loading: false,
      expectedResult: "",
      errorMessage: "",
    })));
  }

  function assignChildIds(instance) {
    const next = { ...instance };
    if (!next.id) next.id = nextId("inst");
    next.props = sanitizePropsForStorage(next.props ?? {});
    next.effects = clone(next.effects ?? []);
    next.state = clone(next.state ?? {});
    next.children = (next.children ?? []).map((child) => assignChildIds(child));
    return next;
  }

  function createInstanceRecord({ modelId, name, variant, props = {}, events, effects = [], children = [], state = {}, id = null, parentId = null, slot = "default" } = {}) {
    hydrate();
    const model = getModel(modelId);
    if (!model) throw new Error(`Modèle introuvable: ${modelId}`);
    const definition = model.definition;
    const ts = nowIso();
    const instance = assignChildIds({
      id: id ?? nextId("inst"),
      modelId,
      name: String(name ?? model.name).trim() || model.name,
      variant: variant ?? model.defaultVariant ?? definition.defaultVariant,
      props: sanitizePropsForStorage(props),
      events: events ? clone(events) : defaultEvents(definition),
      effects: clone(effects),
      children: children.map((child) => createInstanceObject(child)),
      state: clone(state),
      parentId,
      slot: slot ?? "default",
      createdAt: ts,
      updatedAt: ts,
    });
    if (!model.variants?.[instance.variant] && !definition.variants?.[instance.variant]) {
      throw new Error(`Variante inconnue: ${instance.variant}`);
    }
    const issues = validateInstance(instance, model, definition);
    if (issues.length) throw new Error(issues.join("; "));
    return instance;
  }

  function createInstanceObject(spec) {
    const model = getModel(spec.modelId);
    if (!model) throw new Error(`Modèle introuvable: ${spec.modelId}`);
    const definition = model.definition;
    return assignChildIds({
      id: spec.id ?? nextId("inst"),
      modelId: spec.modelId,
      name: spec.name ?? model.name,
      variant: spec.variant ?? model.defaultVariant,
      props: sanitizePropsForStorage(spec.props ?? {}),
      events: spec.events ? clone(spec.events) : defaultEvents(definition),
      effects: clone(spec.effects ?? []),
      children: (spec.children ?? []).map((child) => createInstanceObject(child)),
      state: clone(spec.state ?? {}),
      parentId: null,
      slot: spec.slot ?? "default",
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
  }

  function createInstance(spec) {
    hydrate();
    const instance = createInstanceRecord(spec);
    state.instances.push(instance);
    storage?.saveWidgetInstance?.(instance);
    record("instance:create", { instanceId: instance.id, modelId: instance.modelId, name: instance.name });
    return instance;
  }

  function locateInstance(instanceId, list = state.instances, parent = null) {
    for (const instance of list) {
      if (instance.id === instanceId) return { instance, parent, list };
      const nested = locateInstance(instanceId, instance.children ?? [], instance);
      if (nested) return nested;
    }
    return null;
  }

  function getInstance(instanceId) {
    hydrate();
    const found = locateInstance(instanceId);
    return found ? found.instance : null;
  }

  function listInstances() {
    hydrate();
    return state.instances.map((instance) => ({
      ...instance,
      model: getModel(instance.modelId),
      childCount: (instance.children ?? []).length,
    }));
  }

  function flattenInstances(list = state.instances, depth = 0, output = []) {
    for (const instance of list) {
      output.push({ instance, depth, model: getModel(instance.modelId) });
      flattenInstances(instance.children ?? [], depth + 1, output);
    }
    return output;
  }

  function saveInstanceTree(instance) {
    instance.updatedAt = nowIso();
    const found = locateInstance(instance.id);
    if (found && found.parent) {
      const siblings = found.parent.children ?? [];
      const index = siblings.findIndex((entry) => entry.id === instance.id);
      if (index !== -1) siblings[index] = instance;
    }
    const index = state.instances.findIndex((entry) => entry.id === instance.id);
    if (index !== -1) state.instances[index] = instance;
    else state.instances.push(instance);
    storage?.saveWidgetInstance?.(instance);
  }

  function updateInstance(instanceId, patch = {}) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const current = found.instance;
    const model = getModel(current.modelId);
    if (!model) throw new Error(`Modèle introuvable: ${current.modelId}`);
    const next = {
      ...current,
      name: patch.name !== undefined ? String(patch.name).trim() || current.name : current.name,
      variant: patch.variant ?? current.variant,
      props: patch.props ? sanitizePropsForStorage({ ...current.props, ...patch.props }) : current.props,
      events: patch.events ? clone(patch.events) : current.events,
      effects: patch.effects ? clone(patch.effects) : current.effects,
      children: patch.children ? clone(patch.children) : current.children,
      state: patch.state ? { ...current.state, ...clone(patch.state) } : current.state,
      updatedAt: nowIso(),
    };
    const issues = validateInstance(next, model, model.definition);
    if (issues.length) throw new Error(issues.join("; "));
    saveInstanceTree(next);
    record("instance:update", { instanceId, props: Object.keys(patch.props ?? {}) });
    return next;
  }

  function removeInstanceRecord(instanceId) {
    const found = locateInstance(instanceId);
    if (!found) return false;
    if (found.parent) {
      found.parent.children = (found.parent.children ?? []).filter((entry) => entry.id !== instanceId);
      found.parent.updatedAt = nowIso();
      storage?.saveWidgetInstance?.(found.parent);
    } else {
      state.instances = state.instances.filter((entry) => entry.id !== instanceId);
      storage?.deleteWidgetInstance?.(instanceId);
    }
    state.placements = state.placements.filter((placement) => placement.instanceId !== instanceId);
    for (const placement of state.placements) storage?.saveWidgetPlacement?.(placement);
    return true;
  }

  function deleteInstance(instanceId) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const rootId = found.parent ? findRoot(found.instance.id)?.id : instanceId;
    removeInstanceRecord(instanceId);
    if (rootId) storage?.saveWidgetInstance?.(state.instances.find((entry) => entry.id === rootId) ?? {});
    record("instance:delete", { instanceId });
    return { ok: true, instanceId };
  }

  function findRoot(instanceId, list = state.instances) {
    for (const instance of list) {
      if (instance.id === instanceId) return instance;
      if (locateInstance(instanceId, instance.children ?? [], instance)) return instance;
    }
    return null;
  }

  function duplicateInstance(instanceId) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const cloneDeep = (instance) => ({
      ...clone(instance),
      id: nextId("inst"),
      name: instance.id === instanceId ? `${instance.name} (copie)` : instance.name,
      state: clone(instance.state ?? {}),
      children: (instance.children ?? []).map((child) => cloneDeep(child)),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    const copy = cloneDeep(found.instance);
    if (found.parent) {
      found.parent.children.push(copy);
      found.parent.updatedAt = nowIso();
      storage?.saveWidgetInstance?.(findRoot(found.parent.id) ?? found.parent);
    } else {
      state.instances.push(copy);
      storage?.saveWidgetInstance?.(copy);
    }
    record("instance:duplicate", { sourceId: instanceId, instanceId: copy.id });
    return copy;
  }

  function addChild(parentId, spec) {
    hydrate();
    const found = locateInstance(parentId);
    if (!found) throw new Error(`Instance introuvable: ${parentId}`);
    const parent = found.instance;
    const parentModel = getModel(parent.modelId);
    const definition = parentModel.definition;
    if (!definition.acceptsChildren) throw new Error(`${parentModel.name} n'accepte pas d'enfants`);
    const slot = spec.slot ?? definition.slots?.[0]?.id ?? "default";
    if (definition.slots?.length && !definition.slots.some((entry) => entry.id === slot)) {
      throw new Error(`Emplacement inconnu: ${slot}`);
    }
    const child = createInstanceRecord({ ...spec, parentId, slot });
    if (definition.allowedChildren && !definition.allowedChildren.includes(getModel(child.modelId).widgetType)) {
      throw new Error(`Type ${getModel(child.modelId).widgetType} non autorisé dans ${parentModel.name}`);
    }
    parent.children = [...(parent.children ?? []), child];
    parent.updatedAt = nowIso();
    saveInstanceTree(parent);
    record("instance:addChild", { parentId, childId: child.id, slot });
    return child;
  }

  function removeChild(parentId, childId) {
    hydrate();
    const found = locateInstance(parentId);
    if (!found) throw new Error(`Instance introuvable: ${parentId}`);
    const parent = found.instance;
    const before = (parent.children ?? []).length;
    parent.children = (parent.children ?? []).filter((child) => child.id !== childId);
    if (parent.children.length === before) throw new Error("Enfant introuvable dans ce parent");
    parent.updatedAt = nowIso();
    saveInstanceTree(parent);
    record("instance:removeChild", { parentId, childId });
    return parent;
  }

  function reorderChildren(parentId, slot, orderedIds) {
    hydrate();
    const found = locateInstance(parentId);
    if (!found) throw new Error(`Instance introuvable: ${parentId}`);
    const parent = found.instance;
    const children = [...(parent.children ?? [])];
    const inSlot = children.filter((child) => (child.slot ?? "default") === slot);
    const others = children.filter((child) => (child.slot ?? "default") !== slot);
    const map = new Map(inSlot.map((child) => [child.id, child]));
    if (orderedIds.length !== inSlot.length || orderedIds.some((id) => !map.has(id))) {
      throw new Error("Réorganisation invalide : identifiants d'enfants incohérents");
    }
    parent.children = [...others, ...orderedIds.map((id) => map.get(id))];
    parent.updatedAt = nowIso();
    saveInstanceTree(parent);
    record("instance:reorder", { parentId, slot, orderedIds });
    return parent;
  }

  function instancesUsingModel(modelId) {
    hydrate();
    return flattenInstances().filter((entry) => entry.instance.modelId === modelId).map((entry) => ({
      id: entry.instance.id,
      name: entry.instance.name,
      modelId,
      parentId: entry.instance.parentId ?? null,
      variant: entry.instance.variant,
      hasOverrides: Object.keys(entry.instance.props ?? {}).length > 0,
      depth: entry.depth,
    }));
  }

  function createVariantFromInstance(instanceId, name = null) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const instance = found.instance;
    const model = getModel(instance.modelId);
    if (!model) throw new Error(`Modèle introuvable: ${instance.modelId}`);
    const effective = resolveProps(model, instance);
    const variantIdBase = normalizeText(name || `${instance.name} variante`).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `variante-${Object.keys(model.variants).length + 1}`;
    let variantId = variantIdBase;
    let suffix = 2;
    while (model.variants[variantId]) variantId = `${variantIdBase}-${suffix++}`;
    const variants = { ...clone(model.variants), [variantId]: { label: name || `${instance.name} (variante)`, props: sanitizePropsForStorage(effective) } };
    updateModel(model.id, { variants }, { bumpVersion: true });
    const updated = updateInstance(instanceId, { variant: variantId, props: {} });
    record("model:variant", { modelId: model.id, variantId, sourceInstanceId: instanceId });
    return { variantId, model: getModel(model.id), instance: updated };
  }

  function previewModelUpdate(instanceId) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const instance = found.instance;
    const model = getModel(instance.modelId);
    if (!model) throw new Error(`Modèle introuvable: ${instance.modelId}`);
    const affected = instancesUsingModel(model.id);
    return {
      modelId: model.id,
      modelName: model.name,
      currentVersion: model.version,
      nextVersion: Number(model.version) + 1,
      props: sanitizePropsForStorage({ ...model.defaultProps, ...instance.props }),
      affected,
    };
  }

  function updateInstanceWithMode(instanceId, patch, mode = "instance", { variantName = null } = {}) {
    if (mode === "variant") return createVariantFromInstance(instanceId, variantName);
    if (mode === "model") {
      const found = locateInstance(instanceId);
      if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
      const instance = found.instance;
      const model = getModel(instance.modelId);
      const merged = sanitizePropsForStorage({ ...model.defaultProps, ...instance.props });
      const updatedModel = updateModel(model.id, { defaultProps: merged }, { bumpVersion: true });
      record("instance:updateModel", { instanceId, modelId: model.id, version: updatedModel.version });
      return { model: updatedModel, instance: getInstance(instanceId) };
    }
    return { instance: updateInstance(instanceId, patch) };
  }

  function saveEffectPreset({ name, effect }) {
    hydrate();
    const label = String(name ?? "").trim();
    if (!label) throw new Error("Nom du préréglage requis");
    const issues = validateEffect(effect);
    if (issues.length) throw new Error(issues.join("; "));
    const ts = nowIso();
    const preset = {
      id: nextId("preset"),
      name: label,
      kind: "effect",
      effect: clone(effect),
      createdAt: ts,
      updatedAt: ts,
    };
    state.presets.push(preset);
    storage?.saveWidgetPreset?.(preset);
    record("preset:save", { presetId: preset.id, name: label });
    return preset;
  }

  function listPresets() {
    hydrate();
    return clone(state.presets);
  }

  function deletePreset(presetId) {
    hydrate();
    const before = state.presets.length;
    state.presets = state.presets.filter((entry) => entry.id !== presetId);
    if (state.presets.length === before) throw new Error("Préréglage introuvable");
    storage?.deleteWidgetPreset?.(presetId);
    record("preset:delete", { presetId });
    return { ok: true };
  }

  function applyEffect(instanceId, effect, { presetId = null } = {}) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const nextEffect = { ...clone(effect), id: effect.id ?? nextId("effect") };
    const issues = validateEffect(nextEffect);
    if (issues.length) throw new Error(issues.join("; "));
    const effects = [...(found.instance.effects ?? [])];
    const index = effects.findIndex((entry) => entry.id === nextEffect.id || (entry.trigger === nextEffect.trigger && entry.property === nextEffect.property));
    if (index === -1) effects.push(nextEffect);
    else effects[index] = { ...effects[index], ...nextEffect };
    const instance = updateInstance(instanceId, { effects });
    record("instance:effect:apply", { instanceId, effectId: nextEffect.id, presetId });
    return instance;
  }

  function removeEffect(instanceId, effectId) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const effects = (found.instance.effects ?? []).filter((entry) => entry.id !== effectId);
    if (effects.length === (found.instance.effects ?? []).length) throw new Error("Effet introuvable");
    const instance = updateInstance(instanceId, { effects });
    record("instance:effect:remove", { instanceId, effectId });
    return instance;
  }

  function generateInstance(instanceId, target = "html", options = {}) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    return generateWidget(found.instance, {
      target,
      fragment: options.fragment,
      noGuard: options.noGuard,
      resolveModel: getModel,
    });
  }

  function findExistingModel(widgetType) {
    hydrate();
    return state.models.find((model) => model.widgetType === widgetType) ?? null;
  }

  function ensureModel(widgetType, name = null) {
    const existing = findExistingModel(widgetType);
    if (existing) return getModel(existing.id);
    return createModel({ widgetType, name: name ?? registry.get(widgetType)?.name ?? widgetType });
  }

  function parseDescription(text, { availableActions = [] } = {}) {
    const raw = String(text ?? "").trim();
    if (!raw) throw new Error("Description du widget requise");
    const normalized = normalizeText(raw);
    const quote = quotedText(raw);
    const color = detectColor(raw, "#2563eb");
    const radiusMatch = normalized.match(/(?:arrondi|rayon|radius)[^0-9]{0,12}(\d+)\s*px/);
    const effect = detectEffect(raw);
    const notes = [];
    const specs = [];

    const makeButtonSpec = (label, opts = {}) => {
      const isSubmit = /soumission|soumettre|submit|valider|envoyer/.test(normalized) || opts.submit;
      const props = {
        text: label,
        background: opts.color ?? color,
        color: "#ffffff",
        radius: radiusMatch ? Number(radiusMatch[1]) : 12,
        type: isSubmit ? "submit" : "button",
        icon: /icone|icon/.test(normalized) ? "check" : "",
      };
      if (/compact/.test(normalized)) Object.assign(props, { paddingX: 10, paddingY: 6, fontSize: 13, height: "36px" });
      if (/secondaire|annuler|annulation/.test(normalized) && !opts.primary) {
        Object.assign(props, { background: "#ffffff", color: "#0f172a", borderWidth: 1, borderColor: "#cbd5e1", icon: "" });
      }
      const events = isSubmit
        ? [{ event: "click", enabled: true, condition: "", action: { id: "submit", label: "Soumettre le formulaire", kind: "native", status: "native" }, loading: true, expectedResult: "Soumission unique du formulaire", errorMessage: "La soumission a échoué." }]
        : [{ event: "click", enabled: true, condition: "", action: { id: "unconnected", label: "Action à connecter", kind: "business", status: "unconnected" }, loading: false, expectedResult: "", errorMessage: "" }];
      return { modelId: null, widgetType: "button", name: label, props, events, effects: effect ? [effect] : [] };
    };

    if (/formulaire|form\b/.test(normalized)) {
      const isContact = /contact/.test(normalized);
      const formModel = ensureModel("form", "Formulaire");
      const fieldModel = ensureModel("text-field", "Champ");
      const textareaModel = ensureModel("textarea", "Zone de texte");
      const buttonModel = ensureModel("button", "Bouton");
      const actionsModel = ensureModel("actions-bar", "Barre d'actions");
      const fields = isContact
        ? [
            { modelId: fieldModel.id, name: "Nom", slot: "fields", props: { label: "Nom", name: "nom", placeholder: "Votre nom", required: true, autocomplete: "name" } },
            { modelId: fieldModel.id, name: "Adresse électronique", slot: "fields", props: { label: "Adresse électronique", name: "email", inputType: "email", placeholder: "vous@exemple.fr", required: true, autocomplete: "email" } },
            { modelId: textareaModel.id, name: "Message", slot: "fields", props: { label: "Message", name: "message", placeholder: "Votre message", required: true, rows: 4 } },
          ]
        : [{ modelId: fieldModel.id, name: "Champ", slot: "fields", props: { label: "Champ", name: "champ", required: true } }];
      const cancelButton = { modelId: buttonModel.id, name: "Annuler", slot: "default", props: { text: "Annuler", type: "reset", background: "#ffffff", color: "#0f172a", borderWidth: 1, borderColor: "#cbd5e1", radius: 12, icon: "" }, events: [{ event: "click", enabled: true, condition: "", action: { id: "reset", label: "Réinitialiser", kind: "native", status: "native" }, loading: false, expectedResult: "", errorMessage: "" }] };
      const submitButton = { modelId: buttonModel.id, name: "Envoyer", slot: "default", props: { text: quote || "Envoyer", type: "submit", background: color, color: "#ffffff", radius: radiusMatch ? Number(radiusMatch[1]) : 12, icon: /icone/.test(normalized) ? "send" : "" }, effects: effect ? [effect] : [], events: [{ event: "click", enabled: true, condition: "", action: { id: "submit", label: "Soumettre le formulaire", kind: "native", status: "native" }, loading: true, expectedResult: "Formulaire valide soumis une seule fois", errorMessage: "La soumission a échoué." }] };
      const actionBar = { modelId: actionsModel.id, name: "Barre d'actions", slot: "actions", props: { align: "end" }, children: [cancelButton, submitButton] };
      const formInstance = createInstance({
        modelId: formModel.id,
        name: isContact ? "Formulaire de contact" : "Formulaire",
        props: { title: isContact ? "Contactez-nous" : "Formulaire", description: isContact ? "Remplissez les champs ci-dessous." : "", submitLabel: quote || "Envoyer" },
        children: [...fields, actionBar],
      });
      return { model: getModel(formModel.id), instance: formInstance, notes: ["Formulaire composé : chaque champ et bouton reste modifiable individuellement."] };
    }

    if (/checklist|liste de taches|taches/.test(normalized)) {
      const count = parseTaskCount(raw);
      const model = ensureModel("checklist", "Checklist");
      const tasks = Array.from({ length: count }, (_, index) => ({ id: `task-${index + 1}`, label: `Tâche ${index + 1}`, done: false }));
      const instance = createInstance({
        modelId: model.id,
        name: "Checklist",
        props: { title: quote || "Tâches", tasks, showCounter: true },
      });
      return { model, instance, notes: [`Checklist de ${count} tâches avec compteur ; chaque instance garde son propre état.`] };
    }

    if (/en-tete|header|barre superieure/.test(normalized)) {
      const model = ensureModel("header", "En-tête");
      const instance = createInstance({
        modelId: model.id,
        name: "En-tête",
        props: { brand: quote || "Mon site", navItems: [{ label: "Accueil", value: "#" }, { label: "Produits", value: "#produits" }, { label: "Contact", value: "#contact" }], showProfile: true, profileName: "Profil" },
      });
      return { model, instance, notes: ["En-tête composé : ajoutez des enfants dans les emplacements marque, navigation ou actions."] };
    }

    if (/badge/.test(normalized)) {
      const model = ensureModel("badge", "Badge");
      const instance = createInstance({ modelId: model.id, name: "Badge", props: { text: quote || "Nouveau", background: color, color: "#ffffff" } });
      return { model, instance, notes: [] };
    }

    if (/onglets|tabs/.test(normalized)) {
      const model = ensureModel("tabs", "Onglets");
      const instance = createInstance({ modelId: model.id, name: "Onglets", props: { tabs: [{ label: "Général", value: "general" }, { label: "Détails", value: "details" }], active: "general" } });
      return { model, instance, notes: [] };
    }

    if (/modale|modal|fenetre/.test(normalized)) {
      const model = ensureModel("modal", "Fenêtre modale");
      const instance = createInstance({ modelId: model.id, name: "Fenêtre modale", props: { title: quote || "Confirmation", text: "Voulez-vous continuer ?", triggerLabel: "Ouvrir" } });
      return { model, instance, notes: ["Fenêtre modale avec piège de focus, fermeture Échap et retour du focus."] };
    }

    if (/carte|card/.test(normalized)) {
      const model = ensureModel("card", "Carte");
      const instance = createInstance({ modelId: model.id, name: "Carte", props: { title: quote || "Titre de la carte", background: "#ffffff" } });
      return { model, instance, notes: [] };
    }

    if (/bouton|button|action|valider|soumettre|envoyer/.test(normalized)) {
      const model = ensureModel("button", "Bouton");
      let label = quote;
      if (!label) {
        const after = raw.match(/bouton[^«"»]*?(?:bleu|rouge|vert|orange|gris|noir)?\s*(?:de\s+)?(?:soumission|validation)?\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,30})/i);
        label = after?.[1]?.trim();
      }
      if (!label || /^(de|du|avec|et|pour|qui|bleu|rouge|vert|gris)$/i.test(label)) label = /soumission|soumettre|submit/.test(normalized) ? "Soumettre" : /annul/.test(normalized) ? "Annuler" : "Valider";
      const spec = makeButtonSpec(label);
      const instance = createInstance({
        modelId: model.id,
        name: label,
        props: spec.props,
        events: spec.events,
        effects: spec.effects,
      });
      if (effect) notes.push(`Effet de survol : zoom ${effect.intensity} pendant ${effect.duration} ms, retour à l'état initial, réduction des animations respectée.`);
      if (spec.props.type === "submit") notes.push("Action de soumission native reliée au formulaire parent.");
      else if (availableActions.length) notes.push(`Actions disponibles dans le projet : ${availableActions.map((entry) => entry.name).join(", ")}.`);
      else notes.push("Action métier « À connecter » : aucune API n'est simulée.");
      return { model, instance, notes };
    }

    if (/champ|saisie|input/.test(normalized)) {
      const model = ensureModel("text-field", "Champ");
      const instance = createInstance({ modelId: model.id, name: quote || "Champ", props: { label: quote || "Champ", name: "champ" } });
      return { model, instance, notes: [] };
    }

    if (/alerte|notification|toast/.test(normalized)) {
      const model = ensureModel("alert", "Alerte");
      const instance = createInstance({ modelId: model.id, name: "Alerte", props: { title: quote || "Information", text: "Message de l'alerte" } });
      return { model, instance, notes: [] };
    }

    if (/progression|progress/.test(normalized)) {
      const model = ensureModel("progress", "Progression");
      const instance = createInstance({ modelId: model.id, name: "Progression", props: { label: quote || "Progression" } });
      return { model, instance, notes: [] };
    }

    const model = ensureModel("button", "Bouton");
    const instance = createInstance({ modelId: model.id, name: "Bouton", props: { text: quote || raw.slice(0, 32), background: color }, effects: effect ? [effect] : [] });
    notes.push("Type déduit : bouton. Précisez un autre type pour changer de modèle.");
    return { model, instance, notes };
  }

  function createFromDescription(text, options = {}) {
    return parseDescription(text, options);
  }

  function applyInstruction(instanceId, text) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const instance = found.instance;
    const model = getModel(instance.modelId);
    const definition = model.definition;
    const normalized = normalizeText(text);
    const props = resolveProps(model, instance);
    const updates = {};
    let action = "update";

    if (/variante/.test(normalized)) {
      const result = createVariantFromInstance(instanceId, quotedText(text) || `${instance.name} compact`);
      return { ...result, action: "variant", changed: true, notes: ["Variante créée ; le modèle original est conservé."] };
    }
    if (/mettre a jour le modele|mise a jour du modele/.test(normalized)) {
      const result = updateInstanceWithMode(instanceId, {}, "model");
      return { ...result, action: "model-update", changed: true, notes: [`Modèle mis à jour en version ${result.model.version}.`] };
    }
    if (/compact|plus petit|reduire/.test(normalized)) {
      action = "compact";
      if (props.paddingX !== undefined) updates.paddingX = Math.max(0, Math.round(Number(props.paddingX) * 0.7));
      if (props.paddingY !== undefined) updates.paddingY = Math.max(0, Math.round(Number(props.paddingY) * 0.7));
      if (props.gap !== undefined) updates.gap = Math.max(0, Math.round(Number(props.gap) * 0.75));
      if (props.fontSize !== undefined) updates.fontSize = Math.max(10, Math.round(Number(props.fontSize) - 2));
      if (props.radius !== undefined) updates.radius = Math.max(0, Math.round(Number(props.radius) * 0.75));
      if (typeof props.height === "string" && /px$/.test(props.height)) updates.height = `${Math.max(24, Math.round(parseFloat(props.height) * 0.82))}px`;
      if (definition.id === "checklist") {
        const tasks = props.tasks ?? [];
        if (tasks.length > 1) updates.tasks = tasks.slice(0, Math.max(1, tasks.length - 1));
      }
      if (!Object.keys(updates).length) updates.paddingX = 10;
    } else if (/plus grand|agrandir/.test(normalized)) {
      action = "enlarge";
      if (props.paddingX !== undefined) updates.paddingX = Math.round(Number(props.paddingX) * 1.3);
      if (props.paddingY !== undefined) updates.paddingY = Math.round(Number(props.paddingY) * 1.3);
      if (props.fontSize !== undefined) updates.fontSize = Math.min(48, Number(props.fontSize) + 2);
      if (!Object.keys(updates).length) updates.paddingX = 20;
    }
    const color = detectColor(text, null);
    if (color) updates.background = color;
    const radiusMatch = normalized.match(/(?:arrondi|rayon|radius)[^0-9]{0,12}(\d+)\s*px/);
    if (radiusMatch) updates.radius = Number(radiusMatch[1]);
    const quoted = quotedText(text);
    if (quoted && (definition.id === "button" || definition.id === "icon-button" || definition.id === "link" || definition.id === "badge" || definition.id === "text")) {
      if (/texte|libelle|nom/.test(normalized) || definition.id !== "button") updates.text = quoted;
    }
    const effect = detectEffect(text);
    if (effect && !Object.keys(updates).length && !/retire|supprime/.test(normalized)) {
      const updated = applyEffect(instanceId, effect);
      return { instance: updated, model, action: "effect", changed: true, notes: ["Effet appliqué sans modifier le contenu ni les actions."] };
    }
    if (/retire|supprime/.test(normalized) && /effet|zoom|animation/.test(normalized)) {
      const effects = instance.effects ?? [];
      if (effects.length) {
        const updated = removeEffect(instanceId, effects[effects.length - 1].id);
        return { instance: updated, model, action: "effect-remove", changed: true, notes: ["Effet retiré ; l'action et le contenu sont préservés."] };
      }
    }
    if (!Object.keys(updates).length) {
      return { instance, model, action: "noop", changed: false, notes: ["Instruction non reconnue : aucune modification appliquée."] };
    }
    const updated = updateInstance(instanceId, { props: updates });
    record("instance:instruction", { instanceId, instruction: text, updates });
    return { instance: updated, model, action, changed: true, notes: [`Propriétés modifiées : ${Object.keys(updates).join(", ")}. Identifiant, contenu et actions conservés.`] };
  }

  function previewPlacement({ instanceId, selection, position = "after", scope = null, framework = "static", projectRoot = null } = {}) {
    hydrate();
    const found = locateInstance(instanceId);
    if (!found) throw new Error(`Instance introuvable: ${instanceId}`);
    const instance = found.instance;
    const model = getModel(instance.modelId);
    if (!model) throw new Error(`Modèle introuvable: ${instance.modelId}`);
    const targetInfo = analyzeTarget(selection, model, { projectRoot: projectRoot ?? currentProjectRoot, all: scope === "all" });
    const allowed = targetInfo.allowedPositions;
    let slot = null;
    let normalizedPosition = position;
    if (String(position).startsWith("slot:")) {
      slot = String(position).slice(5);
      normalizedPosition = "inside-end";
    }
    if (!allowed.some((entry) => entry.id === position) && !slot) {
      throw new Error(`Position « ${position} » interdite pour une cible <${targetInfo.tag}>`);
    }
    const repeat = targetInfo.repeat;
    let placementScope = scope;
    let status = "preview";
    let message = null;
    const choices = [];
    if (repeat.count > 1 && !placementScope) {
      status = "needs-scope";
      message = `${repeat.count} éléments semblables détectés. Choisissez la portée du placement.`;
      choices.push({ id: "single", label: "Cette cible uniquement", available: repeat.stable, reason: repeat.stable ? `Clé stable : ${repeat.stableKey}` : "Aucune clé stable : sélectionnez une cible plus précise." });
      choices.push({ id: "all", label: "Toutes les cibles de ce modèle", available: true });
    } else if (placementScope === "single" && repeat.count > 1 && !repeat.stable) {
      status = "ambiguous";
      message = "Cible répétée sans clé stable : le placement reste en prévisualisation et aucune écriture partagée n'est effectuée.";
    } else {
      placementScope = placementScope ?? "single";
    }
    const generated = generateInstance(instanceId, "html", { fragment: true, noGuard: true });
    const persistent = generateInstance(instanceId, "html", { fragment: true });
    let source = {
      ...(targetInfo.source ?? {}),
      supported: false,
      reason: null,
      fingerprint: null,
      locator: null,
    };
    if (targetInfo.resolved) {
      if (targetInfo.resolved.supported === false) {
        source = { ...source, supported: false, reason: targetInfo.resolved.reason };
      } else {
        let matchFingerprints = null;
        if (placementScope === "all" && targetInfo.resolved.locator?.matches) {
          matchFingerprints = targetInfo.resolved.locator.matches.map((entry) => entry.fingerprint);
        }
        source = {
          ...source,
          supported: true,
          file: targetInfo.resolved.file,
          line: targetInfo.resolved.line,
          fingerprint: targetInfo.resolved.fingerprint,
          matchFingerprints,
          locator: targetInfo.resolved.locator,
        };
      }
    } else if (targetInfo.source) {
      source = { ...source, supported: false, reason: "Cible non résolue dans les sources : placement en prévisualisation uniquement." };
    }
    const warnings = [...targetInfo.warnings];
    if (message) warnings.push(message);
    if (!source.supported && source.reason) warnings.push(source.reason);
    const ts = nowIso();
    const placement = {
      id: nextId("placement"),
      instanceId,
      modelId: instance.modelId,
      instanceName: instance.name,
      status,
      message,
      position: normalizedPosition,
      requestedPosition: position,
      slot,
      scope: placementScope,
      framework,
      target: {
        selector: targetInfo.selector,
        tag: targetInfo.tag,
        id: targetInfo.id,
        className: targetInfo.className,
        attributes: selectionContext(selection)?.attributes ?? {},
        text: targetInfo.text,
        url: targetInfo.url,
        title: targetInfo.title,
        parent: targetInfo.parent,
        ancestors: targetInfo.ancestors,
        path: targetInfo.path,
        repeat: targetInfo.repeat,
        dimensions: targetInfo.dimensions,
        allowedPositions: allowed,
        context: {
          selector: targetInfo.selector,
          tag: targetInfo.tag,
          id: targetInfo.id,
          className: targetInfo.className,
          attributes: selectionContext(selection)?.attributes ?? {},
          text: targetInfo.text,
          url: targetInfo.url,
          ancestors: targetInfo.ancestors,
        },
      },
      source,
      preview: { html: generated.html, css: generated.css, js: generated.js, block: persistent.block },
      choices,
      warnings,
      insertion: null,
      verification: null,
      createdAt: ts,
      updatedAt: ts,
    };
    state.placements.push(placement);
    storage?.saveWidgetPlacement?.(placement);
    record("placement:preview", { placementId: placement.id, instanceId, status, position: normalizedPosition, scope: placement.scope });
    return placement;
  }

  function getPlacement(placementId) {
    hydrate();
    const placement = state.placements.find((entry) => entry.id === placementId);
    if (!placement) throw new Error(`Placement introuvable: ${placementId}`);
    return placement;
  }

  function listPlacements() {
    hydrate();
    return clone(state.placements);
  }

  function updatePlacement(placementId, patch = {}) {
    hydrate();
    const placement = getPlacement(placementId);
    if (placement.status === "committed") throw new Error("Placement déjà intégré : annulez-le avant de le modifier");
    const next = { ...placement, ...clone(patch), updatedAt: nowIso() };
    const index = state.placements.findIndex((entry) => entry.id === placementId);
    state.placements[index] = next;
    storage?.saveWidgetPlacement?.(next);
    return next;
  }

  function commitPlacement(placementId) {
    hydrate();
    const placement = getPlacement(placementId);
    if (placement.status === "committed") return { placement, alreadyApplied: true };
    if (placement.status === "needs-scope" || placement.status === "ambiguous") {
      throw new Error(placement.message ?? "Précisez la cible ou la portée avant toute écriture");
    }
    if (placement.status === "undone") throw new Error("Placement annulé : créez une nouvelle prévisualisation");
    const instance = getInstance(placement.instanceId);
    if (!instance) throw new Error("Instance supprimée : placement impossible");
    const generated = generateInstance(placement.instanceId, "html", { fragment: true });
    if (!placement.source?.file) throw new Error("Référence source inconnue : placement en prévisualisation uniquement, aucune écriture effectuée");
    if (!placement.source.supported) throw new Error(placement.source.reason ?? "Intégration durable indisponible pour cette cible");
    const result = applyPlacementInsertion({ projectRoot: currentProjectRoot, placement, generatedBlock: generated.block });
    const next = {
      ...placement,
      status: "committed",
      insertion: {
        file: result.file,
        blockHash: result.blockHash ?? placement.insertion?.blockHash,
        insertedCount: result.insertedCount ?? 1,
        committedAt: nowIso(),
        alreadyApplied: Boolean(result.alreadyApplied),
      },
      verification: { presence: "pending", checkedAt: null },
      updatedAt: nowIso(),
    };
    const index = state.placements.findIndex((entry) => entry.id === placementId);
    state.placements[index] = next;
    storage?.saveWidgetPlacement?.(next);
    record("placement:commit", { placementId, file: result.file, instanceId: placement.instanceId, scope: placement.scope });
    return { placement: next, alreadyApplied: Boolean(result.alreadyApplied), file: result.file, generated };
  }

  function setPlacementVerification(placementId, verification) {
    hydrate();
    const placement = getPlacement(placementId);
    const next = { ...placement, verification: { ...clone(verification), checkedAt: nowIso() }, updatedAt: nowIso() };
    const index = state.placements.findIndex((entry) => entry.id === placementId);
    state.placements[index] = next;
    storage?.saveWidgetPlacement?.(next);
    return next;
  }

  function undoPlacement(placementId) {
    hydrate();
    const placement = getPlacement(placementId);
    if (placement.status !== "committed") {
      if (placement.status === "preview" || placement.status === "needs-scope" || placement.status === "ambiguous") {
        const next = { ...placement, status: "undone", updatedAt: nowIso() };
        const index = state.placements.findIndex((entry) => entry.id === placementId);
        state.placements[index] = next;
        storage?.saveWidgetPlacement?.(next);
        record("placement:discard", { placementId });
        return { placement: next, removed: false };
      }
      throw new Error("Aucun placement intégré à annuler");
    }
    const result = undoPlacementInsertion({ projectRoot: currentProjectRoot, placement });
    const next = {
      ...placement,
      status: "undone",
      undoneAt: nowIso(),
      updatedAt: nowIso(),
      verification: { presence: "absent", checkedAt: nowIso(), removed: Boolean(result.removed) },
    };
    const index = state.placements.findIndex((entry) => entry.id === placementId);
    state.placements[index] = next;
    storage?.saveWidgetPlacement?.(next);
    record("placement:undo", { placementId, file: result.file, removed: result.removed });
    return { placement: next, removed: Boolean(result.removed), file: result.file };
  }

  function history(limit = 50) {
    hydrate();
    return clone(state.history.slice(0, limit));
  }

  function bootstrap() {
    hydrate();
    return {
      registryVersion: "1.0.0",
      families: registry.familiesWithCounts(),
      definitions: registry.list(),
      models: listModels(),
      instances: listInstances(),
      instanceTree: flattenInstances().map((entry) => ({ id: entry.instance.id, name: entry.instance.name, modelId: entry.instance.modelId, widgetType: entry.model?.definition.id ?? null, depth: entry.depth, parentId: entry.instance.parentId ?? null })),
      presets: listPresets(),
      placements: listPlacements(),
      history: history(50),
      validation: registry.validate(),
    };
  }

  return {
    registry,
    hydrate,
    bootstrap,
    getModel,
    listModels,
    createModel,
    updateModel,
    deleteModel,
    validateInstance: (instanceId) => {
      const instance = getInstance(instanceId);
      if (!instance) return ["Instance introuvable"];
      const model = getModel(instance.modelId);
      return model ? validateInstance(instance, model, model.definition) : ["Modèle introuvable"];
    },
    getInstance,
    listInstances,
    flattenInstances,
    createInstance,
    updateInstance,
    updateInstanceWithMode,
    deleteInstance,
    duplicateInstance,
    addChild,
    removeChild,
    reorderChildren,
    instancesUsingModel,
    createVariantFromInstance,
    previewModelUpdate,
    listPresets,
    saveEffectPreset,
    deletePreset,
    applyEffect,
    removeEffect,
    generateInstance,
    createFromDescription,
    applyInstruction,
    previewPlacement,
    getPlacement,
    listPlacements,
    updatePlacement,
    commitPlacement,
    undoPlacement,
    setPlacementVerification,
    history,
    validateEffect,
    setProjectRoot(root) {
      currentProjectRoot = root || "";
    },
    getProjectRoot() {
      return currentProjectRoot;
    },
  };
}
