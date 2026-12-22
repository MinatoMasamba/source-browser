import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Blocks,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  History,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  SelectionPayload,
  WidgetCodeResult,
  WidgetDefinition,
  WidgetEffect,
  WidgetInstance,
  WidgetPlacement,
  WidgetPropSchema,
  WidgetState,
} from "./types";

interface WidgetFactoryProps {
  selection: SelectionPayload | null;
  onClose: () => void;
}

type Stateful = { state?: WidgetState };
type FactoryTab = "props" | "effects" | "children" | "code" | "placement" | "history";

const DEFAULT_EFFECT: WidgetEffect = {
  trigger: "hover",
  property: "transform.scale",
  effect: "zoom",
  intensity: 1.03,
  duration: 160,
  delay: 0,
  easing: "ease-out",
  repeat: "1",
  returnToInitial: true,
  enabled: true,
};

const POSITION_LABELS: Record<string, string> = {
  after: "Après la cible",
  before: "Avant la cible",
  "inside-start": "Début de la cible",
  "inside-end": "Fin de la cible",
};

const STATUS_LABELS: Record<string, string> = {
  preview: "Prévisualisation",
  "needs-scope": "Portée requise",
  ambiguous: "Cible ambiguë",
  committed: "Intégré",
  undone: "Annulé",
};

const TARGET_LABELS: Record<string, string> = {
  html: "HTML/CSS/JS",
  react: "React",
  tailwind: "React + Tailwind",
  flutter: "Flutter",
};

function flattenInstances(list: WidgetInstance[], depth = 0, output: Array<{ instance: WidgetInstance; depth: number }> = []) {
  for (const instance of list) {
    output.push({ instance, depth });
    if (instance.children?.length) flattenInstances(instance.children, depth + 1, output);
  }
  return output;
}

function formatTime(value?: string | null) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return value;
  }
}

function stringifyProp(value: unknown, schema: WidgetPropSchema) {
  if (value === undefined || value === null) return schema.type === "boolean" ? "false" : "";
  if (schema.type === "array" || schema.type === "object" || typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function parseProp(raw: string, schema: WidgetPropSchema) {
  if (schema.type === "boolean") return raw === "true" || raw === "1";
  if (schema.type === "number" || schema.type === "range") return raw === "" ? undefined : Number(raw);
  if (schema.type === "array" || schema.type === "object") {
    const trimmed = raw.trim();
    if (!trimmed) return schema.type === "array" ? [] : {};
    const parsed = JSON.parse(trimmed);
    if (schema.type === "array" && !Array.isArray(parsed)) throw new Error(`« ${schema.label} » doit être un tableau JSON`);
    if (schema.type === "object" && (Array.isArray(parsed) || typeof parsed !== "object" || parsed === null)) {
      throw new Error(`« ${schema.label} » doit être un objet JSON`);
    }
    return parsed;
  }
  return raw;
}

export default function WidgetFactory({ selection, onClose }: WidgetFactoryProps) {
  const api = typeof window !== "undefined" ? window.sourceBrowser : undefined;
  const [state, setState] = useState<WidgetState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<FactoryTab>("props");
  const [description, setDescription] = useState("");
  const [instruction, setInstruction] = useState("");
  const [filter, setFilter] = useState("");
  const [propDraft, setPropDraft] = useState<Record<string, string>>({});
  const [codeTarget, setCodeTarget] = useState("html");
  const [code, setCode] = useState<WidgetCodeResult | null>(null);
  const [codeFile, setCodeFile] = useState(0);
  const [previewDoc, setPreviewDoc] = useState("");
  const [placement, setPlacement] = useState<WidgetPlacement | null>(null);
  const [position, setPosition] = useState("after");
  const [scope, setScope] = useState<"" | "single" | "all">("");
  const [effectDraft, setEffectDraft] = useState<WidgetEffect>({ ...DEFAULT_EFFECT });
  const [presetName, setPresetName] = useState("");
  const [childType, setChildType] = useState("");
  const [childSlot, setChildSlot] = useState("default");
  const [modelName, setModelName] = useState("");
  const [variantName, setVariantName] = useState("");
  const copyTimer = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    setError(null);
    try {
      const next = await api.widgetBootstrap();
      setState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, [refresh]);

  const execute = useCallback(async <T extends Stateful>(fn: () => Promise<T>, success?: string): Promise<T | null> => {
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result?.state) setState(result.state);
      if (success) setNotice(success);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const allInstances = useMemo(() => flattenInstances(state?.instances ?? []), [state?.instances]);
  const selected = useMemo(() => allInstances.find((entry) => entry.instance.id === selectedId)?.instance ?? null, [allInstances, selectedId]);
  const selectedModel = useMemo(() => {
    if (!selected) return null;
    return state?.models.find((model) => model.id === selected.modelId) ?? selected.model ?? null;
  }, [selected, state?.models]);
  const definition = useMemo<WidgetDefinition | null>(() => {
    if (!selectedModel) return null;
    return selectedModel.definition ?? state?.definitions.find((entry) => entry.id === selectedModel.widgetType) ?? null;
  }, [selectedModel, state?.definitions]);
  const effectiveProps = useMemo(() => ({ ...(selectedModel?.defaultProps ?? {}), ...(selected?.props ?? {}) }), [selectedModel, selected]);
  const propSchemas = definition?.props ?? [];
  const allowedChildren = useMemo(() => {
    if (!definition) return [];
    const ids = definition.allowedChildren?.length ? definition.allowedChildren : (state?.definitions ?? []).map((entry) => entry.id);
    return ids.map((id) => state?.definitions.find((entry) => entry.id === id)).filter(Boolean) as WidgetDefinition[];
  }, [definition, state?.definitions]);
  const slots = definition?.slots?.length ? definition.slots : [{ id: "default", label: "Contenu" }];

  useEffect(() => {
    if (!selected) return;
    const draft: Record<string, string> = {};
    for (const schema of propSchemas) draft[schema.key] = stringifyProp(effectiveProps[schema.key], schema);
    setPropDraft(draft);
    setModelName(selectedModel?.name ?? "");
    setInstruction("");
  }, [selected?.id, selectedModel?.id, selectedModel?.version, effectiveProps, propSchemas]);

  useEffect(() => {
    if (!definition) return;
    const list = allowedChildren;
    if (!list.some((entry) => entry.id === childType)) setChildType(list[0]?.id ?? "");
    const slotIds = slots.map((slot) => slot.id);
    if (!slotIds.includes(childSlot)) setChildSlot(slotIds[0] ?? "default");
  }, [definition, allowedChildren, childType, childSlot, slots]);

  useEffect(() => {
    if (!api || !selected) {
      setPreviewDoc("");
      return;
    }
    let cancelled = false;
    void api
      .widgetCode({ instanceId: selected.id, target: "html" })
      .then((result) => {
        if (cancelled) return;
        setPreviewDoc(result.document ?? `<!doctype html><html><head><meta charset="utf-8"><style>${result.css ?? ""}</style></head><body style="margin:16px;font-family:system-ui">${result.html ?? ""}<script>${result.js ?? ""}</script></body></html>`);
      })
      .catch((err) => {
        if (!cancelled) setPreviewDoc(`<pre style="color:#b91c1c;padding:16px">${err instanceof Error ? err.message : String(err)}</pre>`);
      });
    return () => {
      cancelled = true;
    };
  }, [api, selected?.id, state]);

  useEffect(() => {
    if (!api || !selected || tab !== "code") return;
    let cancelled = false;
    setCode(null);
    void api
      .widgetCode({ instanceId: selected.id, target: codeTarget })
      .then((result) => {
        if (cancelled) return;
        setCode(result);
        setCodeFile(0);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [api, selected?.id, state, tab, codeTarget]);

  const filteredDefinitions = useMemo(() => {
    const query = filter.trim().toLowerCase();
    const list = state?.definitions ?? [];
    if (!query) return list;
    return list.filter((entry) => `${entry.name} ${entry.id} ${entry.family} ${entry.description ?? ""}`.toLowerCase().includes(query));
  }, [filter, state?.definitions]);

  async function ensureModel(def: WidgetDefinition) {
    const existing = state?.models.find((model) => model.widgetType === def.id);
    if (existing) return existing.id;
    const created = await api!.widgetModelSave({ widgetType: def.id, name: def.name });
    setState(created.state);
    return created.model.id as string;
  }

  async function quickCreate(def: WidgetDefinition) {
    setBusy(true);
    setError(null);
    try {
      const modelId = await ensureModel(def);
      const created = await api!.widgetInstanceCreate({ modelId, name: def.name, props: {} });
      setState(created.state);
      setSelectedId(created.instance.id);
      setNotice(`Widget « ${def.name} » créé.`);
      setTab("props");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDescribe() {
    if (!description.trim()) {
      setError("Décrivez le widget à créer.");
      return;
    }
    const result = await execute(() => api!.widgetDescribe({ text: description.trim() }), "Widget créé depuis la description.");
    if (result?.instance) {
      setSelectedId(result.instance.id as string);
      setDescription("");
      if (Array.isArray(result.notes) && result.notes.length) setNotice(result.notes.join(" "));
      setTab("props");
    }
  }

  async function handleInstruction() {
    if (!selected || !instruction.trim()) return;
    const result = await execute(() => api!.widgetInstruction({ instanceId: selected.id, text: instruction.trim() }));
    if (result) {
      setInstruction("");
      if (Array.isArray(result.notes) && result.notes.length) setNotice(result.notes.join(" "));
    }
  }

  async function applyProps() {
    if (!selected) return;
    let nextProps: Record<string, unknown>;
    try {
      nextProps = {};
      for (const schema of propSchemas) {
        const raw = propDraft[schema.key] ?? "";
        const value = parseProp(raw, schema);
        if (value !== undefined) nextProps[schema.key] = value;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    await execute(() => api!.widgetInstanceUpdate({ instanceId: selected.id, patch: { props: nextProps } }), "Propriétés enregistrées.");
  }

  async function duplicateSelected() {
    if (!selected) return;
    const result = await execute(() => api!.widgetInstanceDuplicate({ instanceId: selected.id }), "Instance dupliquée (indépendante).");
    if (result?.instance) setSelectedId(result.instance.id as string);
  }

  async function deleteSelected() {
    if (!selected) return;
    const result = await execute(() => api!.widgetInstanceDelete({ instanceId: selected.id }), "Instance supprimée.");
    if (result) {
      setSelectedId(null);
      if (placement?.instanceId === selected.id) setPlacement(null);
    }
  }

  async function createVariant() {
    if (!selected) return;
    const result = await execute(() => api!.widgetInstanceVariant({ instanceId: selected.id, name: variantName.trim() || null }), "Variante créée ; le modèle original est conservé.");
    if (result) setVariantName("");
  }

  async function updateModelFromInstance() {
    if (!selected) return;
    await execute(
      () => api!.widgetInstanceUpdate({ instanceId: selected.id, patch: { name: modelName.trim() || undefined }, mode: "model" }),
      "Modèle mis à jour (nouvelle version).",
    );
  }

  async function applyEffect() {
    if (!selected) return;
    const effect = { ...effectDraft, intensity: Number(effectDraft.intensity), duration: Number(effectDraft.duration), delay: Number(effectDraft.delay ?? 0), enabled: effectDraft.enabled !== false };
    await execute(() => api!.widgetEffectApply({ instanceId: selected.id, effect }), "Effet appliqué sans modifier contenu ni action.");
  }

  async function removeEffect(effectId: string) {
    if (!selected) return;
    await execute(() => api!.widgetEffectRemove({ instanceId: selected.id, effectId }), "Effet retiré.");
  }

  async function savePreset() {
    if (!presetName.trim()) {
      setError("Nom du préréglage requis.");
      return;
    }
    const effect = { ...effectDraft, intensity: Number(effectDraft.intensity), duration: Number(effectDraft.duration), delay: Number(effectDraft.delay ?? 0), enabled: effectDraft.enabled !== false };
    const result = await execute(() => api!.widgetPresetSave({ name: presetName.trim(), effect }), "Préréglage enregistré.");
    if (result) setPresetName("");
  }

  async function applyPreset(preset: Record<string, any>) {
    if (!selected) return;
    await execute(() => api!.widgetEffectApply({ instanceId: selected.id, effect: preset.effect, presetId: preset.id }), `Préréglage « ${preset.name} » appliqué.`);
  }

  async function addChild() {
    if (!selected || !childType) return;
    const childDef = state?.definitions.find((entry) => entry.id === childType);
    if (!childDef) return;
    setBusy(true);
    setError(null);
    try {
      const modelId = await ensureModel(childDef);
      const result = await api!.widgetChildAdd({ parentId: selected.id, spec: { modelId, name: childDef.name, slot: childSlot, props: {} } });
      setState(result.state);
      setNotice(`Enfant « ${childDef.name} » ajouté.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeChild(childId: string) {
    if (!selected) return;
    await execute(() => api!.widgetChildRemove({ parentId: selected.id, childId }), "Enfant retiré.");
  }

  async function moveChild(childId: string, slotId: string, direction: -1 | 1) {
    if (!selected) return;
    const siblings = (selected.children ?? []).filter((child) => (child.slot ?? "default") === slotId);
    const ids = siblings.map((child) => child.id);
    const index = ids.indexOf(childId);
    const target = index + direction;
    if (index === -1 || target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await execute(() => api!.widgetChildReorder({ parentId: selected.id, slot: slotId, orderedIds: ids }), "Ordre des enfants mis à jour.");
  }

  async function runPreview(nextPosition = position, nextScope = scope) {
    if (!selected) return;
    if (!selection) {
      setError("Sélectionnez une cible dans la page avant de prévisualiser le placement.");
      return;
    }
    if (placement?.status === "preview") {
      await api?.widgetPlacementClear({ placementId: placement.id }).catch(() => null);
    }
    const result = await execute(() => api!.widgetPlacementPreview({ instanceId: selected.id, selection, position: nextPosition, scope: nextScope || null, framework: state?.framework ?? "static" }));
    if (result) {
      setPlacement(result.placement);
      if (result.placement.status === "preview" && result.domPreview && result.domPreview.ok === false) {
        setNotice(`Prévisualisation prête, mais aperçu DOM indisponible : ${String(result.domPreview.error ?? "page non attachée")}`);
      } else if (result.placement.status === "preview") {
        setNotice("Prévisualisation dans la page (aucune écriture source).");
      } else {
        setNotice(result.placement.message ?? "Précisez la cible ou la portée.");
      }
    }
  }

  async function repositionPreview(nextPosition = position, nextScope = scope) {
    if (!selected) return;
    if (placement?.status !== "preview") {
      await runPreview(nextPosition, nextScope);
      return;
    }
    const result = await execute(() => api!.widgetPlacementReposition({ placementId: placement.id, position: nextPosition, scope: nextScope || null }));
    if (result) setPlacement(result.placement);
  }

  async function clearPreview() {
    const result = await execute(() => api!.widgetPlacementClear({ placementId: placement?.status === "preview" ? placement.id : null }));
    if (result) {
      setPlacement((prev) => (prev && prev.status === "preview" ? { ...prev, status: "undone" } : prev));
      setNotice("Prévisualisation retirée.");
    }
  }

  async function commitPlacement() {
    if (!placement) return;
    const result = await execute(() => api!.widgetPlacementCommit({ placementId: placement.id }));
    if (result) {
      setPlacement(result.placement);
      const verification = result.verification ?? result.placement.verification;
      const presence = verification?.presence;
      if (presence === "present") setNotice(`Intégration vérifiée dans le rendu (${verification?.count ?? 1} occurrence(s)).`);
      else if (presence === "not-found") setNotice("Source écrite, mais le widget n'a pas été retrouvé après rechargement. Vérifiez le rendu.");
      else setNotice("Source écrite. Vérification du rendu indisponible (page non attachée).");
    }
  }

  async function undoPlacement() {
    if (!placement) return;
    const result = await execute(() => api!.widgetPlacementUndo({ placementId: placement.id }));
    if (result) {
      setPlacement(result.placement);
      setNotice(result.removed ? "Intégration annulée ; les modifications indépendantes sont préservées." : "Aucune intégration supprimée.");
    }
  }

  async function copyCode() {
    if (!code) return;
    const file = code.files?.[codeFile];
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.content);
      setNotice(`${file.name} copié.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function downloadCode() {
    if (!code) return;
    for (const file of code.files ?? []) {
      const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
    }
    setNotice("Fichiers générés téléchargés.");
  }

  const currentCodeFile = code?.files?.[codeFile] ?? null;
  const latestPlacements = state?.placements ?? [];

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#0b1220] text-slate-200" role="region" aria-label="Widget Factory">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0d1526] px-3 py-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/30 to-emerald-500/20 text-sky-300">
          <Blocks size={16} />
        </div>
        <div className="mr-2 min-w-0">
          <div className="text-sm font-semibold tracking-tight text-slate-100">Widget Factory</div>
          <div className="text-[10px] text-slate-500">Fabrique de widgets — modèles, variantes, effets, placements vérifiés</div>
        </div>
        <div className="hidden items-center gap-2 rounded-md border border-slate-800 bg-slate-900/50 px-2 py-1 text-[10px] text-slate-400 xl:flex">
          <span>{state?.definitions.length ?? 0} types</span>
          <span className="text-slate-700">·</span>
          <span>{state?.models.length ?? 0} modèles</span>
          <span className="text-slate-700">·</span>
          <span>{allInstances.length} instances</span>
          <span className="text-slate-700">·</span>
          <span className="truncate" title={state?.projectRoot ?? ""}>{state?.projectRoot ? state.projectRoot.split(/[\\/]/).slice(-2).join("/") : "Aucun projet"}</span>
          <span className="text-slate-700">·</span>
          <span>{state?.framework ?? "static"}</span>
        </div>
        {state?.validation?.length ? (
          <span className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-300">
            <AlertTriangle size={11} /> {state.validation.length} alerte(s)
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[10px] text-emerald-400">
            <CheckCircle2 size={11} /> Registre valide
          </span>
        )}
        {busy && (
          <span className="flex items-center gap-1 text-[10px] text-sky-300">
            <Loader2 size={12} className="animate-spin" /> Traitement…
          </span>
        )}
        <button
          type="button"
          onClick={() => void refresh()}
          title="Rafraîchir la fabrique"
          className="ml-auto flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/60 hover:text-slate-100"
        >
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Rafraîchir
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Fermer Widget Factory"
          aria-label="Fermer Widget Factory"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X size={16} />
        </button>
      </header>

      {error && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-900/60 bg-red-950/50 px-3 py-1.5 text-xs text-red-300">
          <span className="flex items-center gap-2"><AlertTriangle size={13} /> {error}</span>
          <button type="button" onClick={() => setError(null)} className="rounded p-0.5 hover:bg-red-900/50"><X size={13} /></button>
        </div>
      )}
      {notice && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-sky-900/50 bg-sky-950/40 px-3 py-1.5 text-[11px] text-sky-200">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="rounded p-0.5 hover:bg-sky-900/50"><X size={12} /></button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 shrink-0 flex-col border-r border-slate-800 bg-[#0d1526]">
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <div className="mb-3 rounded-lg border border-sky-500/30 bg-sky-500/5 p-2">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                <Sparkles size={12} /> Décrire un widget
              </div>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="Ex. : bouton bleu « Payer » avec zoom au survol, checklist de trois tâches, formulaire de contact…"
                aria-label="Description du widget"
                className="w-full resize-none rounded border border-slate-700 bg-slate-950/60 p-1.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70"
              />
              <button
                type="button"
                onClick={() => void handleDescribe()}
                disabled={busy}
                className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50"
              >
                <Sparkles size={12} /> Créer depuis la description
              </button>
              <div className="mt-1.5 text-[9px] leading-relaxed text-slate-500">
                Les actions métier ne sont jamais simulées : sans API projet, elles restent « À connecter ».
              </div>
            </div>

            <div className="mb-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Instances</span>
                <span className="text-[9px] text-slate-600">{allInstances.length}</span>
              </div>
              <div className="space-y-0.5">
                {allInstances.map(({ instance, depth }) => (
                  <button
                    key={instance.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(instance.id);
                      setTab("props");
                    }}
                    style={{ paddingLeft: `${8 + depth * 12}px` }}
                    className={`flex w-full items-center justify-between gap-1 rounded px-2 py-1 text-left text-[11px] ${
                      selectedId === instance.id ? "bg-sky-500/15 text-sky-200" : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                    }`}
                  >
                    <span className="truncate">{instance.name}</span>
                    <span className="shrink-0 text-[9px] text-slate-600">{instance.model?.widgetType ?? ""}</span>
                  </button>
                ))}
                {!allInstances.length && <div className="px-1 text-[10px] text-slate-600">Aucune instance. Créez depuis une description ou la bibliothèque.</div>}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Bibliothèque</span>
                <span className="text-[9px] text-slate-600">{state?.definitions.length ?? 0}</span>
              </div>
              <input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Filtrer les types de widgets…"
                aria-label="Filtrer la bibliothèque de widgets"
                className="mb-1.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70"
              />
              <div className="space-y-0.5">
                {filteredDefinitions.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => void quickCreate(def)}
                    disabled={busy}
                    title={def.description}
                    className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{def.name}</span>
                      <span className="block truncate text-[9px] text-slate-600">{def.family}</span>
                    </span>
                    <Plus size={11} className="shrink-0 text-slate-600" />
                  </button>
                ))}
                {!filteredDefinitions.length && <div className="px-1 text-[10px] text-slate-600">Aucun type ne correspond au filtre.</div>}
              </div>
            </div>
          </div>
        </aside>

        {!selected ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-xs text-slate-500">
            <Blocks size={28} className="text-slate-700" />
            <div>
              <div className="mb-1 text-sm font-medium text-slate-300">Aucun widget sélectionné</div>
              <p className="max-w-md leading-relaxed">
                Décrivez un widget, choisissez un type dans la bibliothèque, puis prévisualisez-le et intégrez-le dans la page et la source du projet.
              </p>
            </div>
            <div className="grid max-w-2xl grid-cols-1 gap-1.5 text-left text-[10px] text-slate-500 md:grid-cols-3">
              <div className="rounded border border-slate-800 bg-slate-900/40 p-2">1. Créez ou modifiez une instance : propriétés, variante, effets séparés des actions.</div>
              <div className="rounded border border-slate-800 bg-slate-900/40 p-2">2. Prévisualisez le placement dans la page sans aucune écriture source.</div>
              <div className="rounded border border-slate-800 bg-slate-900/40 p-2">3. Intégrez dans la source HTML, rechargez, vérifiez la présence et annulez si besoin.</div>
            </div>
            <div className="text-[10px] text-slate-600">
              {selection?.context ? `Cible sélectionnée : ${selection.context.selector}` : "Aucune cible sélectionnée dans la page."}
            </div>
          </div>
        ) : (
          <>
            <section className="flex w-[440px] shrink-0 flex-col border-r border-slate-800 bg-[#0c1424]">
              <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-slate-800 px-2 py-1.5">
                {(
                  [
                    { id: "props", label: "Propriétés", icon: Layers },
                    { id: "effects", label: "Effets", icon: Sparkles },
                    { id: "children", label: "Enfants", icon: Blocks },
                    { id: "code", label: "Code", icon: Code2 },
                    { id: "placement", label: "Placement", icon: Eye },
                    { id: "history", label: "Historique", icon: History },
                  ] as Array<{ id: FactoryTab; label: string; icon: any }>
                ).map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setTab(entry.id)}
                      className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] ${
                        tab === entry.id ? "bg-sky-500/15 text-sky-200" : "text-slate-500 hover:bg-slate-800/70 hover:text-slate-200"
                      }`}
                    >
                      <Icon size={11} /> {entry.label}
                    </button>
                  );
                })}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-xs">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-100">{selected.name}</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      {definition?.name ?? selectedModel?.name ?? selected.modelId} · variante {selected.variant ?? "default"} · {selected.id}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => void duplicateSelected()} title="Dupliquer l'instance" className="rounded border border-slate-700 p-1 text-slate-400 hover:border-sky-500/60 hover:text-sky-200">
                      <Copy size={12} />
                    </button>
                    <button type="button" onClick={() => void deleteSelected()} title="Supprimer l'instance" className="rounded border border-slate-700 p-1 text-slate-400 hover:border-red-500/60 hover:text-red-300">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {tab === "props" && (
                  <div className="space-y-3">
                    <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500" htmlFor="widget-instruction">Instruction en langage naturel</label>
                      <div className="flex gap-1">
                        <input
                          id="widget-instruction"
                          value={instruction}
                          onChange={(event) => setInstruction(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") void handleInstruction();
                          }}
                          placeholder="Ex. : plus compact, couleur bleu, arrondi 8px, ajoute un zoom 4% au survol…"
                          className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950/60 px-2 py-1.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70"
                        />
                        <button type="button" onClick={() => void handleInstruction()} disabled={busy} className="flex items-center gap-1 rounded bg-sky-600 px-2 py-1 text-[11px] text-white hover:bg-sky-500 disabled:opacity-50">
                          <Send size={11} /> Appliquer
                        </button>
                      </div>
                      <div className="mt-1 text-[9px] text-slate-600">Les actions et le contenu sont préservés sauf demande explicite de texte.</div>
                    </div>

                    <div className="space-y-2">
                      {propSchemas.map((schema) => {
                        const value = propDraft[schema.key] ?? "";
                        const id = `widget-prop-${schema.key}`;
                        return (
                          <div key={schema.key}>
                            <label htmlFor={id} className="mb-0.5 flex items-center justify-between text-[10px] font-medium text-slate-400">
                              <span>{schema.label}{schema.required ? <span className="text-red-400"> *</span> : null}</span>
                              <span className="text-[9px] text-slate-600">{schema.group ?? schema.type}</span>
                            </label>
                            {schema.type === "boolean" ? (
                              <select id={id} value={value} onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/70">
                                <option value="true">Oui</option>
                                <option value="false">Non</option>
                              </select>
                            ) : schema.type === "select" && schema.options?.length ? (
                              <select id={id} value={value} onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/70">
                                {schema.options.map((option) => (
                                  <option key={option} value={option}>{option}</option>
                                ))}
                              </select>
                            ) : schema.type === "array" || schema.type === "object" ? (
                              <textarea
                                id={id}
                                value={value}
                                onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))}
                                rows={Math.min(8, Math.max(3, value.split("\n").length))}
                                spellCheck={false}
                                className="mono w-full resize-y rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-sky-500/70"
                              />
                            ) : schema.type === "color" ? (
                              <div className="flex items-center gap-1.5">
                                <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#2563eb"} onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))} aria-label={`${schema.label} : sélecteur de couleur`} className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent" />
                                <input id={id} value={value} onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))} className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/70" />
                              </div>
                            ) : schema.type === "textarea" ? (
                              <textarea id={id} value={value} onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))} rows={3} className="w-full resize-y rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/70" />
                            ) : (
                              <input
                                id={id}
                                type={schema.type === "number" || schema.type === "range" ? "number" : "text"}
                                value={value}
                                onChange={(event) => setPropDraft((prev) => ({ ...prev, [schema.key]: event.target.value }))}
                                min={schema.min}
                                max={schema.max}
                                step={schema.step}
                                placeholder={schema.placeholder}
                                className="w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70"
                              />
                            )}
                            {schema.help && <div className="mt-0.5 text-[9px] text-slate-600">{schema.help}</div>}
                          </div>
                        );
                      })}
                    </div>

                    <button type="button" onClick={() => void applyProps()} disabled={busy} className="w-full rounded-md bg-sky-600 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50">
                      Enregistrer les propriétés
                    </button>

                    <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Modèle & variantes</div>
                      <div className="mb-1.5 flex gap-1">
                        <input value={modelName} onChange={(event) => setModelName(event.target.value)} aria-label="Nom du modèle" className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/70" />
                        <button type="button" onClick={() => void updateModelFromInstance()} disabled={busy} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200">
                          Mettre à jour le modèle
                        </button>
                      </div>
                      <div className="flex gap-1">
                        <input value={variantName} onChange={(event) => setVariantName(event.target.value)} placeholder="Nom de la nouvelle variante" aria-label="Nom de la variante" className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70" />
                        <button type="button" onClick={() => void createVariant()} disabled={busy} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200">
                          Créer une variante
                        </button>
                      </div>
                      <div className="mt-1 text-[9px] text-slate-600">Version modèle : {selectedModel?.version ?? 1} · {state?.models.length ?? 0} modèle(s)</div>
                    </div>

                    <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Événements & actions</div>
                      {(selected.events ?? []).length ? (
                        <div className="space-y-1">
                          {(selected.events ?? []).map((event, index) => {
                            const action = (event.action ?? {}) as Record<string, any>;
                            return (
                            <div key={index} className="rounded border border-slate-800 bg-slate-950/40 p-1.5 text-[10px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-300">{String(event.event)}</span>
                                <span className={`rounded px-1.5 py-0.5 text-[9px] ${action.status === "unconnected" ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}>
                                  {String(action.status ?? "native")}
                                </span>
                              </div>
                              <div className="mt-0.5 text-slate-500">{String(action.label ?? "")}</div>
                              {event.expectedResult ? <div className="text-slate-600">Attendu : {String(event.expectedResult)}</div> : null}
                              {event.errorMessage ? <div className="text-slate-600">Erreur : {String(event.errorMessage)}</div> : null}
                            </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-600">Aucun événement métier.</div>
                      )}
                    </div>
                  </div>
                )}

                {tab === "effects" && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Effets de l'instance</div>
                      {(selected.effects ?? []).length ? (
                        <div className="space-y-1">
                          {(selected.effects ?? []).map((effect, index) => (
                            <div key={effect.id ?? index} className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/40 p-1.5 text-[10px]">
                              <div>
                                <div className="text-slate-300">{effect.trigger} · {effect.property} · {effect.effect ?? ""}</div>
                                <div className="text-slate-500">intensité {effect.intensity} · {effect.duration} ms · délai {effect.delay ?? 0} ms · {effect.easing ?? "ease-out"} · retour initial {effect.returnToInitial === false ? "non" : "oui"}</div>
                              </div>
                              <button type="button" onClick={() => void removeEffect(String(effect.id ?? ""))} title="Retirer l'effet" className="rounded border border-slate-700 p-1 text-slate-400 hover:border-red-500/60 hover:text-red-300">
                                <Trash2 size={11} />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-600">Aucun effet. Les effets sont séparés des événements et des actions.</div>
                      )}
                    </div>

                    <div className="space-y-2 rounded border border-slate-800 bg-slate-900/40 p-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ajouter un effet</div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[10px] text-slate-400">Déclencheur
                          <select value={effectDraft.trigger} onChange={(event) => setEffectDraft((prev) => ({ ...prev, trigger: event.target.value }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                            {["hover", "focus", "press", "load"].map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </label>
                        <label className="text-[10px] text-slate-400">Propriété
                          <select value={effectDraft.property} onChange={(event) => setEffectDraft((prev) => ({ ...prev, property: event.target.value }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                            {["transform.scale", "transform.translateY", "opacity", "background"].map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </label>
                        <label className="text-[10px] text-slate-400">Intensité
                          <input type="number" step="0.01" min="0.01" max="10" value={effectDraft.intensity} onChange={(event) => setEffectDraft((prev) => ({ ...prev, intensity: Number(event.target.value) }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200" />
                        </label>
                        <label className="text-[10px] text-slate-400">Durée (ms)
                          <input type="number" min="0" max="5000" value={effectDraft.duration} onChange={(event) => setEffectDraft((prev) => ({ ...prev, duration: Number(event.target.value) }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200" />
                        </label>
                        <label className="text-[10px] text-slate-400">Délai (ms)
                          <input type="number" min="0" max="5000" value={effectDraft.delay ?? 0} onChange={(event) => setEffectDraft((prev) => ({ ...prev, delay: Number(event.target.value) }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200" />
                        </label>
                        <label className="text-[10px] text-slate-400">Courbe
                          <select value={effectDraft.easing ?? "ease-out"} onChange={(event) => setEffectDraft((prev) => ({ ...prev, easing: event.target.value }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                            {["ease", "ease-out", "ease-in", "ease-in-out", "linear", "spring"].map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </label>
                        <label className="text-[10px] text-slate-400">Répétition
                          <select value={String(effectDraft.repeat ?? "1")} onChange={(event) => setEffectDraft((prev) => ({ ...prev, repeat: event.target.value }))} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                            <option value="1">1</option>
                            <option value="once">once</option>
                            <option value="infinite">infinite</option>
                          </select>
                        </label>
                        <label className="flex items-end gap-1.5 text-[10px] text-slate-400">
                          <input type="checkbox" checked={effectDraft.returnToInitial !== false} onChange={(event) => setEffectDraft((prev) => ({ ...prev, returnToInitial: event.target.checked }))} /> Retour à l'état initial
                        </label>
                      </div>
                      <button type="button" onClick={() => void applyEffect()} disabled={busy} className="w-full rounded-md bg-sky-600 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50">
                        Appliquer l'effet
                      </button>
                    </div>

                    <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Préréglages</div>
                      <div className="mb-1.5 flex gap-1">
                        <input value={presetName} onChange={(event) => setPresetName(event.target.value)} placeholder="Nom du préréglage" aria-label="Nom du préréglage" className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70" />
                        <button type="button" onClick={() => void savePreset()} disabled={busy} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200">Enregistrer</button>
                      </div>
                      <div className="space-y-1">
                        {(state?.presets ?? []).map((preset) => (
                          <div key={String(preset.id)} className="flex items-center justify-between gap-1 rounded border border-slate-800 bg-slate-950/40 px-1.5 py-1 text-[10px]">
                            <span className="truncate text-slate-300">{String(preset.name)}</span>
                            <div className="flex shrink-0 items-center gap-1">
                              <button type="button" onClick={() => void applyPreset(preset)} className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200">Appliquer</button>
                              <button type="button" onClick={() => void execute(() => api!.widgetPresetDelete({ presetId: String(preset.id) }), "Préréglage supprimé.")} title="Supprimer le préréglage" className="rounded p-0.5 text-slate-500 hover:text-red-300"><Trash2 size={10} /></button>
                            </div>
                          </div>
                        ))}
                        {!(state?.presets ?? []).length && <div className="text-[10px] text-slate-600">Aucun préréglage enregistré.</div>}
                      </div>
                    </div>
                  </div>
                )}

                {tab === "children" && (
                  <div className="space-y-3">
                    {!definition?.acceptsChildren ? (
                      <div className="rounded border border-slate-800 bg-slate-900/40 p-2 text-[10px] text-slate-500">
                        {definition?.name ?? "Ce widget"} n'accepte pas d'enfants.
                      </div>
                    ) : (
                      <>
                        {slots.map((slot) => {
                          const children = (selected.children ?? []).filter((child) => (child.slot ?? "default") === slot.id);
                          return (
                            <div key={slot.id} className="rounded border border-slate-800 bg-slate-900/40 p-2">
                              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Emplacement · {slot.label ?? slot.id} <span className="text-slate-600">({slot.id})</span></div>
                              <div className="space-y-1">
                                {children.map((child, index) => (
                                  <div key={child.id} className="flex items-center justify-between gap-1 rounded border border-slate-800 bg-slate-950/40 px-1.5 py-1 text-[10px]">
                                    <button type="button" onClick={() => setSelectedId(child.id)} className="min-w-0 truncate text-left text-slate-300 hover:text-sky-300" title="Ouvrir cet enfant">
                                      {child.name} <span className="text-slate-600">({child.model?.widgetType ?? child.modelId})</span>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <button type="button" onClick={() => void moveChild(child.id, slot.id, -1)} disabled={index === 0} title="Monter" className="rounded border border-slate-700 px-1 text-[9px] text-slate-400 hover:text-sky-200 disabled:opacity-30">↑</button>
                                      <button type="button" onClick={() => void moveChild(child.id, slot.id, 1)} disabled={index === children.length - 1} title="Descendre" className="rounded border border-slate-700 px-1 text-[9px] text-slate-400 hover:text-sky-200 disabled:opacity-30">↓</button>
                                      <button type="button" onClick={() => void removeChild(child.id)} title="Retirer l'enfant" className="rounded p-0.5 text-slate-500 hover:text-red-300"><Trash2 size={10} /></button>
                                    </div>
                                  </div>
                                ))}
                                {!children.length && <div className="text-[10px] text-slate-600">Aucun enfant dans cet emplacement.</div>}
                              </div>
                            </div>
                          );
                        })}

                        <div className="space-y-2 rounded border border-slate-800 bg-slate-900/40 p-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ajouter un enfant</div>
                          <label className="block text-[10px] text-slate-400">Type
                            <select value={childType} onChange={(event) => setChildType(event.target.value)} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                              {allowedChildren.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                            </select>
                          </label>
                          {slots.length > 1 && (
                            <label className="block text-[10px] text-slate-400">Emplacement
                              <select value={childSlot} onChange={(event) => setChildSlot(event.target.value)} className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200">
                                {slots.map((slot) => <option key={slot.id} value={slot.id}>{slot.label ?? slot.id}</option>)}
                              </select>
                            </label>
                          )}
                          <button type="button" onClick={() => void addChild()} disabled={busy || !childType} className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50">
                            <Plus size={12} /> Ajouter l'enfant
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {tab === "code" && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(TARGET_LABELS).map(([target, label]) => (
                        <button key={target} type="button" onClick={() => setCodeTarget(target)} className={`rounded border px-2 py-1 text-[10px] ${codeTarget === target ? "border-sky-500/60 bg-sky-500/15 text-sky-200" : "border-slate-700 text-slate-400 hover:text-slate-200"}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="rounded border border-slate-800 bg-slate-900/40 p-1.5 text-[9px] leading-relaxed text-slate-500">
                      HTML/CSS/JS et React/Tailwind/Flutter génèrent du code exportable. Seuls les projets HTML/templates (static, django) autorisent l'intégration durable automatisée dans la source.
                    </div>
                    {code ? (
                      <>
                        <div className="flex flex-wrap items-center gap-1">
                          {code.files?.map((file, index) => (
                            <button key={file.name} type="button" onClick={() => setCodeFile(index)} className={`rounded px-2 py-1 text-[10px] ${codeFile === index ? "bg-sky-500/15 text-sky-200" : "text-slate-500 hover:text-slate-200"}`}>
                              {file.name}
                            </button>
                          ))}
                          <button type="button" onClick={() => void copyCode()} title="Copier le fichier" className="ml-auto rounded border border-slate-700 p-1 text-slate-400 hover:text-sky-200"><Copy size={11} /></button>
                          <button type="button" onClick={downloadCode} title="Télécharger tous les fichiers" className="rounded border border-slate-700 p-1 text-slate-400 hover:text-sky-200"><Download size={11} /></button>
                        </div>
                        {currentCodeFile && (
                          <pre className="max-h-[420px] overflow-auto rounded border border-slate-800 bg-slate-950/80 p-2 text-[10px] leading-relaxed text-slate-300">
                            <code>{currentCodeFile.content}</code>
                          </pre>
                        )}
                        {code.warnings?.length ? (
                          <div className="space-y-1 rounded border border-amber-500/30 bg-amber-500/5 p-1.5 text-[10px] text-amber-300">
                            {code.warnings.map((warning, index) => <div key={index}>{warning}</div>)}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-[10px] text-slate-500"><Loader2 size={12} className="animate-spin" /> Génération du code…</div>
                    )}
                  </div>
                )}

                {tab === "placement" && (
                  <div className="space-y-3">
                    <div className={`rounded border p-2 text-[10px] ${selection ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : "border-amber-500/30 bg-amber-500/5 text-amber-200"}`}>
                      {selection?.context ? (
                        <>
                          <div className="font-medium">Cible sélectionnée</div>
                          <div className="mono mt-0.5 truncate text-[10px] text-slate-300">{selection.context.selector}</div>
                          <div className="mt-0.5 text-slate-500">
                            {selection.context.tag}
                            {selection.context.repeat ? ` · ${selection.context.repeat.count} élément(s) semblable(s) · clé stable : ${selection.context.repeat.stableKey ?? "aucune"}` : ""}
                          </div>
                        </>
                      ) : (
                        "Aucune cible sélectionnée. Activez Inspect et cliquez un élément dans la page."
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-slate-400">Position
                        <select
                          value={position}
                          onChange={(event) => {
                            const next = event.target.value;
                            setPosition(next);
                            if (placement?.status === "preview") void repositionPreview(next, scope);
                          }}
                          className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200"
                        >
                          {Object.entries(POSITION_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                          {definition?.slots?.map((slot) => <option key={slot.id} value={`slot:${slot.id}`}>Emplacement : {slot.label ?? slot.id}</option>)}
                        </select>
                      </label>
                      <label className="text-[10px] text-slate-400">Portée
                        <select
                          value={scope}
                          onChange={(event) => {
                            const next = event.target.value as "" | "single" | "all";
                            setScope(next);
                            if (placement?.status === "preview") void repositionPreview(position, next);
                          }}
                          className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-[11px] text-slate-200"
                        >
                          <option value="">Automatique</option>
                          <option value="single">Cette cible uniquement</option>
                          <option value="all">Toutes les cibles du modèle</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => void runPreview()} disabled={busy || !selection} className="flex items-center gap-1.5 rounded-md bg-sky-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50">
                        <Eye size={12} /> Prévisualiser dans la page
                      </button>
                      {placement?.status === "preview" && (
                        <button type="button" onClick={() => void clearPreview()} disabled={busy} className="rounded-md border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-red-500/60 hover:text-red-300 disabled:opacity-50">
                          Retirer l'aperçu
                        </button>
                      )}
                    </div>

                    {placement && (
                      <div className="space-y-2 rounded border border-slate-800 bg-slate-900/40 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Placement {placement.id}</span>
                          <span className={`rounded px-1.5 py-0.5 text-[9px] ${
                            placement.status === "preview"
                              ? "bg-sky-500/15 text-sky-300"
                              : placement.status === "committed"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : placement.status === "undone"
                                  ? "bg-slate-700/50 text-slate-400"
                                  : "bg-amber-500/15 text-amber-300"
                          }`}>
                            {STATUS_LABELS[placement.status] ?? placement.status}
                          </span>
                        </div>
                        {placement.message && <div className="text-[10px] text-amber-300">{placement.message}</div>}
                        {placement.choices?.length ? (
                          <div className="space-y-1">
                            {placement.choices.map((choice) => (
                              <button
                                key={choice.id}
                                type="button"
                                disabled={!choice.available || busy}
                                onClick={() => {
                                  setScope(choice.id as "single" | "all");
                                  void runPreview(position, choice.id as "single" | "all");
                                }}
                                className="flex w-full items-center justify-between gap-2 rounded border border-slate-700 px-2 py-1 text-left text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200 disabled:opacity-40"
                              >
                                <span>{choice.label}</span>
                                <span className="text-[9px] text-slate-600">{choice.available ? "Choisir" : choice.reason}</span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <div className="space-y-0.5 text-[10px] text-slate-500">
                          <div>Position : {placement.position}{placement.slot ? ` (emplacement ${placement.slot})` : ""} · portée : {placement.scope ?? "—"}</div>
                          <div>
                            Source : {placement.source?.supported
                              ? <span className="text-emerald-300">{placement.source.file}:{placement.source.line ?? "?"}</span>
                              : <span className="text-amber-300">{placement.source?.reason ?? "non résolue"}</span>}
                          </div>
                          {placement.source?.fingerprint && <div className="mono truncate text-[9px] text-slate-600">empreinte {placement.source.fingerprint}</div>}
                          {placement.source?.supported && (
                            <div className="text-[9px] text-slate-600">
                              Intégration durable : {placement.framework === "static" || placement.framework === "django" ? "autorisée" : "limitée aux sources HTML/templates"} · marqueurs et empreinte vérifiés à l'annulation.
                            </div>
                          )}
                        </div>
                        {placement.warnings?.length ? (
                          <div className="space-y-1 rounded border border-amber-500/30 bg-amber-500/5 p-1.5 text-[10px] text-amber-300">
                            {placement.warnings.map((warning, index) => <div key={index}>{warning}</div>)}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap gap-1.5">
                          {placement.status === "preview" && placement.source?.supported && (
                            <button type="button" onClick={() => void commitPlacement()} disabled={busy} className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
                              <CheckCircle2 size={12} /> Intégrer dans la source
                            </button>
                          )}
                          {placement.status === "committed" && (
                            <button type="button" onClick={() => void undoPlacement()} disabled={busy} className="rounded-md border border-red-500/50 px-2.5 py-1.5 text-[11px] text-red-300 hover:bg-red-500/10 disabled:opacity-50">
                              Annuler l'intégration
                            </button>
                          )}
                        </div>
                        {placement.insertion?.file && (
                          <div className="text-[10px] text-slate-500">
                            Fichier : <span className="text-slate-300">{placement.insertion.file}</span> · {placement.insertion.insertedCount ?? 1} occurrence(s) · empreinte bloc {String(placement.insertion.blockHash ?? "").slice(0, 12)}…
                          </div>
                        )}
                        {placement.verification && (
                          <div className={`rounded border p-1.5 text-[10px] ${
                            placement.verification.presence === "present" || placement.verification.presence === "absent"
                              ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-300"
                              : placement.verification.presence === "pending"
                                ? "border-slate-700 bg-slate-950/40 text-slate-400"
                                : "border-amber-500/30 bg-amber-500/5 text-amber-300"
                          }`}>
                            Vérification : {placement.verification.presence ?? "inconnue"}
                            {placement.verification.count !== undefined ? ` · ${placement.verification.count} occurrence(s) détectée(s)` : ""}
                            {placement.verification.error ? ` · ${placement.verification.error}` : ""}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Placements récents</div>
                      <div className="space-y-1">
                        {latestPlacements.slice().reverse().slice(0, 12).map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => {
                              setPlacement(entry);
                              setSelectedId(entry.instanceId);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/40 px-1.5 py-1 text-left text-[10px] text-slate-400 hover:border-sky-500/40 hover:text-slate-200"
                          >
                            <span className="min-w-0 truncate">{entry.instanceName ?? entry.instanceId} · {entry.source?.file ?? entry.target?.selector ?? "cible"}</span>
                            <span className="shrink-0 text-[9px] text-slate-600">{STATUS_LABELS[entry.status] ?? entry.status} · {formatTime(entry.updatedAt)}</span>
                          </button>
                        ))}
                        {!latestPlacements.length && <div className="text-[10px] text-slate-600">Aucun placement. Prévisualisez puis intégrez un widget.</div>}
                      </div>
                    </div>
                  </div>
                )}

                {tab === "history" && (
                  <div className="space-y-1">
                    {(state?.history ?? []).map((entry) => (
                      <div key={String(entry.id)} className="rounded border border-slate-800 bg-slate-900/40 p-1.5 text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-300">{String(entry.action)}</span>
                          <span className="text-[9px] text-slate-600">{formatTime(entry.createdAt)}</span>
                        </div>
                        <pre className="mono mt-0.5 overflow-x-auto whitespace-pre-wrap break-all text-[9px] text-slate-500">{JSON.stringify(entry.payload, null, 2)}</pre>
                      </div>
                    ))}
                    {!(state?.history ?? []).length && <div className="text-[10px] text-slate-600">Aucune action enregistrée.</div>}
                  </div>
                )}
              </div>
            </section>

            <section className="flex min-w-0 flex-1 flex-col bg-[#09101d]">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <Eye size={12} /> Prévisualisation réelle · {selected.name}
                </div>
                <div className="text-[9px] text-slate-600">{definition?.family} · {selectedModel?.name ?? ""} v{selectedModel?.version ?? 1}</div>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden p-3">
                <iframe
                  title={`Prévisualisation de ${selected.name}`}
                  srcDoc={previewDoc}
                  sandbox="allow-scripts allow-forms"
                  className="h-full w-full rounded-lg border border-slate-800 bg-white"
                />
              </div>
              <div className="shrink-0 border-t border-slate-800 px-3 py-1.5 text-[9px] leading-relaxed text-slate-600">
                Prévisualisation isolée (iframe). Le placement dans la page se fait dans l'onglet Placement après sélection d'une cible avec Inspect. Effets avec réduction des animations et interactions clavier/focus pris en charge.
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
