import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Blocks,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Crosshair,
  FileCode2,
  FlaskConical,
  FolderOpen,
  GitBranch,
  Globe,
  History,
  Layers,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minus,
  MousePointer2,
  Network,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Sparkles,
  Square,
  Terminal,
  X,
} from "lucide-react";
import CloneStudio from "./CloneStudio";
import PreviewTools from './PreviewTools';
import MarkdownContent from './MarkdownContent';
import DesignLibrary from "./DesignLibrary";
import WidgetFactory from "./WidgetFactory";
import ResizeHandle from "./ResizeHandle";
import type {
  AgentInfo,
  AgentMessageRecord,
  AgentModelInfo,
  AgentSessionSummary,
  AgentTraceEvent,
  AppInfo,
  BottomTab,
  BrowserTab,
  ConsoleEntry,
  DesignResource,
  EditRecord,
  ElementContext,
  HistoryData,
  LeftTab,
  ProjectInfo,
  SelectionPayload,
  SkillSelectionResult,
  SkillSummary,
} from "./types";

const Webview: any = "webview";

const MODE_OPTIONS = [
  { value: "browse", label: "Browse" },
  { value: "inspect", label: "Inspect" },
  { value: "edit", label: "Edit" },
  { value: "ai-edit", label: "AI Edit" },
  { value: "design", label: "Design" },
  { value: "test", label: "Test" },
  { value: "debug", label: "Debug" },
  { value: "compare", label: "Compare" },
  { value: "flutter", label: "Flutter" },
];

const VIEWPORT_PRESETS: Record<string, { width: number; height: number; label: string } | null> = {
  desktop: null,
  tablet: { width: 768, height: 1024, label: "Tablette 768×1024" },
  mobile: { width: 390, height: 844, label: "Mobile 390×844" },
  mobileSmall: { width: 360, height: 740, label: "Petit mobile 360×740" },
};

const LEFT_SIDEBAR_MIN = 220;
const LEFT_SIDEBAR_MAX = 560;
const LEFT_SIDEBAR_DEFAULT = 288;
const RIGHT_SIDEBAR_MIN = 240;
const RIGHT_SIDEBAR_MAX = 620;
const RIGHT_SIDEBAR_DEFAULT = 320;
const BOTTOM_PANEL_MIN = 140;
const BOTTOM_PANEL_MAX = 560;
const BOTTOM_PANEL_DEFAULT = 224;

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function readStoredSize(key: string, fallback: number, min: number, max: number) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampNumber(parsed, min, max) : fallback;
  } catch {
    return fallback;
  }
}

function formatTokenCount(value: number | undefined) {
  if (!value || value <= 0) return "Non exposée";
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} M tokens`;
  }
  if (value >= 1000) {
    return `${Math.round(value / 1000).toLocaleString("fr-FR")} k tokens`;
  }
  return `${value.toLocaleString("fr-FR")} tokens`;
}

function formatModelPrice(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} / M tokens`;
}

function hasPricing(info: AgentModelInfo | undefined) {
  return Boolean(
    info && (Number.isFinite(info.inputPricePerMillion) || Number.isFinite(info.outputPricePerMillion)),
  );
}

function ModelInfoPopover({ model, info, agentLabel }: { model: string; info?: AgentModelInfo; agentLabel: string }) {
  const provider = info?.provider || (model.includes("/") ? model.split("/")[0] : "");
  const rows: Array<{ label: string; value: string; hint?: string }> = [
    {
      label: "Fenêtre de contexte",
      value: formatTokenCount(info?.contextWindow),
      hint: info?.contextWindowSource || (info?.contextWindow ? undefined : "Le fournisseur ne publie pas cette valeur."),
    },
    { label: "Budget local de contexte", value: formatTokenCount(info?.contextBudgetTokens) },
    { label: "Sortie max locale", value: formatTokenCount(info?.maxOutput) },
  ];
  if (hasPricing(info)) {
    rows.push(
      { label: "Tarif entrée", value: formatModelPrice(info?.inputPricePerMillion) },
      { label: "Tarif sortie", value: formatModelPrice(info?.outputPricePerMillion), hint: info?.pricingSource },
    );
  } else {
    rows.push({ label: "Tarification", value: "Non configurée" });
  }
  if (info?.tools) rows.push({ label: "Outils", value: info.tools });
  if (info?.vision) rows.push({ label: "Vision", value: info.vision });
  if (info?.reasoning) rows.push({ label: "Raisonnement", value: info.reasoning });

  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute bottom-full right-full z-50 mb-2 mr-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-sky-500/40 bg-[#0b1220] p-3 text-[11px] text-slate-200 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="mono truncate font-semibold text-slate-100" title={model}>
            {model}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            {agentLabel}
            {provider ? ` · ${provider}` : ""}
          </div>
        </div>
        {info?.available === false ? (
          <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-300">
            {info?.status || "indisponible"}
          </span>
        ) : (
          <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
            {info?.status || "disponible"}
          </span>
        )}
      </div>
      <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-2">
            <span className="text-[10px] text-slate-500">{row.label}</span>
            <span className="min-w-0 break-words text-right text-[10px] text-slate-200" title={row.value}>
              {row.value}
            </span>
            {row.hint ? <span className="col-span-2 text-right text-[9px] text-slate-600">{row.hint}</span> : null}
          </div>
        ))}
      </div>
      {info?.modality ? (
        <div className="mt-2 border-t border-slate-800 pt-2 text-[9px] leading-relaxed text-slate-500">
          {info.modality}
        </div>
      ) : null}
      {!info ? (
        <div className="mt-2 border-t border-slate-800 pt-2 text-[9px] text-slate-500">
          Informations détaillées indisponibles pour cet agent.
        </div>
      ) : null}
    </div>
  );
}

const AGENT_LABELS: Record<string, string> = {
  "sa-agent": "SA_agent",
  opencode: "OpenCode",
  "claude-code": "Claude Code",
  codex: "Codex",
  gemini: "Gemini CLI",
  deepseek: "DeepSeek",
  generic: "Générique (prompt)",
};

type HeaderMenuId = "file" | "edit" | "view" | "window" | "help";

interface HeaderMenuItem {
  label?: string;
  shortcut?: string;
  onSelect?: () => void;
  disabled?: boolean;
  separator?: boolean;
}

type CloneSourceType = "url" | "image" | "zip" | "figma" | "html";

type QueuedInstruction = { instruction: string; designContext?: string; visualEdits?: EditRecord[] };

type StyleFieldControl = "number" | "length" | "select" | "text";

interface StyleFieldDef {
  prop: string;
  label: string;
  placeholder?: string;
  control?: StyleFieldControl;
  options?: string[];
  suggestions?: string[];
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
}

const STYLE_GROUPS: Array<{ title: string; fields: StyleFieldDef[] }> = [
  {
    title: "Positionnement",
    fields: [
      {
        prop: "position",
        label: "Position",
        control: "select",
        options: ["static", "relative", "absolute", "fixed", "sticky"],
      },
      { prop: "top", label: "Haut", placeholder: "auto, 0px, 12px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "right", label: "Droite", placeholder: "auto, 0px, 12px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "bottom", label: "Bas", placeholder: "auto, 0px, 12px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "left", label: "Gauche", placeholder: "auto, 0px, 12px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "z-index", label: "Z-index", placeholder: "10, 100, -1", control: "number" },
      {
        prop: "float",
        label: "Float",
        control: "select",
        options: ["none", "left", "right", "inline-start", "inline-end"],
      },
      {
        prop: "clear",
        label: "Clear",
        control: "select",
        options: ["none", "left", "right", "both", "inline-start", "inline-end"],
      },
      { prop: "transform", label: "Transform", placeholder: "translateX(8px) rotate(2deg)" },
      {
        prop: "transform-origin",
        label: "Origine",
        control: "select",
        options: ["center", "top", "bottom", "left", "right", "top left", "top center", "top right", "center left", "center right", "bottom left", "bottom center", "bottom right"],
      },
    ],
  },
  {
    title: "Dimensionnement",
    fields: [
      { prop: "width", label: "Largeur", placeholder: "auto, 160px, 100%", control: "length", unit: "px", suggestions: ["auto", "fit-content", "max-content", "min-content", "100%", "50%"] },
      { prop: "height", label: "Hauteur", placeholder: "auto, 40px, 100%", control: "length", unit: "px", suggestions: ["auto", "fit-content", "max-content", "min-content", "100%", "50%"] },
      { prop: "min-width", label: "Largeur min", placeholder: "auto, 0, 120px", control: "length", unit: "px", suggestions: ["auto", "0", "0px", "100%", "120px"] },
      { prop: "min-height", label: "Hauteur min", placeholder: "auto, 0, 40px", control: "length", unit: "px", suggestions: ["auto", "0", "0px", "100%", "40px"] },
      { prop: "max-width", label: "Largeur max", placeholder: "none, 100%, 480px", control: "length", unit: "px", suggestions: ["none", "100%", "50%", "480px"] },
      { prop: "max-height", label: "Hauteur max", placeholder: "none, 100%, 320px", control: "length", unit: "px", suggestions: ["none", "100%", "50%", "320px"] },
      {
        prop: "box-sizing",
        label: "Box-sizing",
        control: "select",
        options: ["content-box", "border-box"],
      },
      {
        prop: "aspect-ratio",
        label: "Ratio",
        control: "select",
        options: ["auto", "1 / 1", "4 / 3", "3 / 2", "16 / 9", "21 / 9"],
      },
      {
        prop: "overflow",
        label: "Overflow",
        control: "select",
        options: ["visible", "hidden", "clip", "scroll", "auto"],
      },
      {
        prop: "overflow-x",
        label: "Overflow X",
        control: "select",
        options: ["visible", "hidden", "clip", "scroll", "auto"],
      },
      {
        prop: "overflow-y",
        label: "Overflow Y",
        control: "select",
        options: ["visible", "hidden", "clip", "scroll", "auto"],
      },
    ],
  },
  {
    title: "Espacement",
    fields: [
      { prop: "margin", label: "Margin", placeholder: "0, auto, 8px 16px", control: "length", unit: "px", suggestions: ["0", "auto", "0 auto", "8px", "8px 16px"] },
      { prop: "margin-top", label: "Margin haut", placeholder: "auto, 8px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "margin-right", label: "Margin droite", placeholder: "auto, 8px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "margin-bottom", label: "Margin bas", placeholder: "auto, 8px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "margin-left", label: "Margin gauche", placeholder: "auto, 8px", control: "length", unit: "px", suggestions: ["auto", "0px", "8px", "16px"] },
      { prop: "padding", label: "Padding", placeholder: "0, 8px 16px", control: "length", unit: "px", suggestions: ["0", "8px", "8px 16px", "16px"] },
      { prop: "padding-top", label: "Padding haut", placeholder: "8px", control: "length", unit: "px", suggestions: ["0px", "8px", "16px"] },
      { prop: "padding-right", label: "Padding droite", placeholder: "16px", control: "length", unit: "px", suggestions: ["0px", "8px", "16px"] },
      { prop: "padding-bottom", label: "Padding bas", placeholder: "8px", control: "length", unit: "px", suggestions: ["0px", "8px", "16px"] },
      { prop: "padding-left", label: "Padding gauche", placeholder: "16px", control: "length", unit: "px", suggestions: ["0px", "8px", "16px"] },
      { prop: "gap", label: "Gap", placeholder: "normal, 8px 12px", control: "length", unit: "px", suggestions: ["normal", "0px", "8px", "8px 12px", "16px"] },
      { prop: "row-gap", label: "Row gap", placeholder: "normal, 8px", control: "length", unit: "px", suggestions: ["normal", "0px", "8px", "12px", "16px"] },
      { prop: "column-gap", label: "Column gap", placeholder: "normal, 12px", control: "length", unit: "px", suggestions: ["normal", "0px", "8px", "12px", "16px"] },
    ],
  },
  {
    title: "Disposition",
    fields: [
      {
        prop: "display",
        label: "Display",
        control: "select",
        options: ["block", "inline", "inline-block", "flex", "inline-flex", "grid", "inline-grid", "contents", "flow-root", "table", "table-cell", "list-item", "none"],
      },
      {
        prop: "flex-direction",
        label: "Flex direction",
        control: "select",
        options: ["row", "row-reverse", "column", "column-reverse"],
      },
      {
        prop: "flex-wrap",
        label: "Flex wrap",
        control: "select",
        options: ["nowrap", "wrap", "wrap-reverse"],
      },
      {
        prop: "justify-content",
        label: "Justify",
        control: "select",
        options: ["flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly", "start", "end", "stretch", "normal"],
      },
      {
        prop: "align-items",
        label: "Align items",
        control: "select",
        options: ["stretch", "flex-start", "flex-end", "center", "baseline", "start", "end", "normal"],
      },
      {
        prop: "align-content",
        label: "Align content",
        control: "select",
        options: ["normal", "stretch", "flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly", "start", "end"],
      },
      {
        prop: "align-self",
        label: "Align self",
        control: "select",
        options: ["auto", "stretch", "flex-start", "flex-end", "center", "baseline", "start", "end"],
      },
      { prop: "flex-grow", label: "Flex grow", placeholder: "0, 1", control: "number", step: 1, min: 0 },
      { prop: "flex-shrink", label: "Flex shrink", placeholder: "1", control: "number", step: 1, min: 0 },
      { prop: "flex-basis", label: "Flex basis", placeholder: "auto, 0, 160px", control: "length", unit: "px", suggestions: ["auto", "content", "0", "0px", "100%", "160px"] },
      { prop: "order", label: "Order", placeholder: "1, -1", control: "number", step: 1 },
      { prop: "grid-template-columns", label: "Grille colonnes", placeholder: "1fr 1fr" },
      { prop: "grid-template-rows", label: "Grille lignes", placeholder: "auto 1fr" },
      {
        prop: "grid-auto-flow",
        label: "Grille flux",
        control: "select",
        options: ["row", "column", "dense", "row dense", "column dense"],
      },
      { prop: "grid-column", label: "Grille colonne", placeholder: "1 / span 2" },
      { prop: "grid-row", label: "Grille ligne", placeholder: "1 / span 2" },
    ],
  },
  {
    title: "Typographie",
    fields: [
      { prop: "font-family", label: "Police", placeholder: "Figtree, sans-serif" },
      { prop: "font-size", label: "Taille", placeholder: "16px, 1rem", control: "length", unit: "px", suggestions: ["0.875rem", "1rem", "16px", "18px", "24px", "32px"] },
      {
        prop: "font-weight",
        label: "Graisse",
        control: "select",
        options: ["100", "200", "300", "400", "500", "600", "700", "800", "900", "normal", "bold", "lighter", "bolder"],
      },
      {
        prop: "font-style",
        label: "Style",
        control: "select",
        options: ["normal", "italic", "oblique"],
      },
      { prop: "line-height", label: "Interligne", placeholder: "normal, 1.5, 24px", control: "length", unit: "", step: 0.1, suggestions: ["normal", "1", "1.2", "1.5", "24px"] },
      { prop: "letter-spacing", label: "Letter spacing", placeholder: "normal, 0.02em", control: "length", unit: "px", step: 0.1, suggestions: ["normal", "0", "0.02em", "0.05em", "1px"] },
      {
        prop: "text-align",
        label: "Alignement",
        control: "select",
        options: ["left", "center", "right", "justify", "start", "end"],
      },
      {
        prop: "text-decoration",
        label: "Décoration",
        control: "select",
        options: ["none", "underline", "overline", "line-through", "underline line-through"],
      },
      {
        prop: "text-transform",
        label: "Casse",
        control: "select",
        options: ["none", "uppercase", "lowercase", "capitalize"],
      },
      {
        prop: "white-space",
        label: "White-space",
        control: "select",
        options: ["normal", "nowrap", "pre", "pre-wrap", "pre-line", "break-spaces"],
      },
      { prop: "color", label: "Couleur texte", placeholder: "#e2e8f0" },
    ],
  },
  {
    title: "Apparence",
    fields: [
      { prop: "background-color", label: "Fond", placeholder: "#0ea5e9" },
      { prop: "background-image", label: "Image fond", placeholder: "url(...), none" },
      {
        prop: "background-size",
        label: "Taille fond",
        control: "select",
        options: ["auto", "cover", "contain", "100% 100%", "100% auto", "auto 100%"],
      },
      {
        prop: "background-position",
        label: "Position fond",
        control: "select",
        options: ["center", "top", "bottom", "left", "right", "left top", "right top", "left bottom", "right bottom", "center top", "center bottom", "0% 0%", "50% 50%", "100% 100%"],
      },
      {
        prop: "background-repeat",
        label: "Répétition fond",
        control: "select",
        options: ["no-repeat", "repeat", "repeat-x", "repeat-y", "space", "round"],
      },
      { prop: "border", label: "Bordure", placeholder: "1px solid #334155" },
      { prop: "border-width", label: "Bordure épaisseur", placeholder: "0, thin, 1px", control: "length", unit: "px", suggestions: ["0", "thin", "medium", "thick", "1px", "2px"] },
      {
        prop: "border-style",
        label: "Bordure style",
        control: "select",
        options: ["none", "hidden", "solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset"],
      },
      { prop: "border-color", label: "Bordure couleur", placeholder: "#334155" },
      { prop: "border-radius", label: "Rayon", placeholder: "0, 8px, 999px", control: "length", unit: "px", suggestions: ["0", "4px", "8px", "12px", "999px", "50%"] },
      { prop: "box-shadow", label: "Ombre", placeholder: "0 4px 12px rgba(0,0,0,.25)" },
      { prop: "opacity", label: "Opacité", placeholder: "0.8", control: "number", step: 0.05, min: 0, max: 1 },
      { prop: "outline", label: "Outline", placeholder: "2px solid #38bdf8" },
      {
        prop: "cursor",
        label: "Curseur",
        control: "select",
        options: ["default", "pointer", "text", "move", "grab", "grabbing", "not-allowed", "wait", "help", "zoom-in", "zoom-out", "crosshair", "none", "auto"],
      },
      {
        prop: "pointer-events",
        label: "Pointer events",
        control: "select",
        options: ["auto", "none"],
      },
      {
        prop: "visibility",
        label: "Visibilité",
        control: "select",
        options: ["visible", "hidden", "collapse"],
      },
      {
        prop: "object-fit",
        label: "Object fit",
        control: "select",
        options: ["fill", "contain", "cover", "none", "scale-down"],
      },
      {
        prop: "vertical-align",
        label: "Align vertical",
        control: "select",
        options: ["baseline", "top", "middle", "bottom", "text-top", "text-bottom", "sub", "super"],
      },
    ],
  },
];

function formatTime(value?: number | string) {
  if (!value) return "";
  const date = typeof value === "number" ? new Date(value) : new Date(value);
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatSessionDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  return `${date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

function basename(value: string) {
  return value.split(/[\\/]/).filter(Boolean).at(-1) ?? value;
}

function localProjectFileUrl(root: string, file: string) {
  const normalizedRoot = root.replace(/\\/g, "/");
  const encodedPath = file.split("/").map(encodeURIComponent).join("/");
  return `file://${normalizedRoot.startsWith("/") ? "" : "/"}${normalizedRoot}/${encodedPath}`;
}

interface FileTreeNode {
  name: string;
  path: string;
  file?: string;
  children?: FileTreeNode[];
}

function buildFileTree(files: string[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];
  for (const file of files) {
    const parts = file.split("/").filter(Boolean);
    let level = root;
    let currentPath = "";
    parts.forEach((part, index) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isFile = index === parts.length - 1;
      if (isFile) {
        level.push({ name: part, path: currentPath, file });
      } else {
        let folder = level.find((node) => !node.file && node.name === part);
        if (!folder) {
          folder = { name: part, path: currentPath, children: [] };
          level.push(folder);
        }
        level = folder.children!;
      }
    });
  }
  const sortNodes = (nodes: FileTreeNode[]): FileTreeNode[] => nodes
    .sort((a, b) => {
      if (Boolean(a.file) !== Boolean(b.file)) return a.file ? 1 : -1;
      return a.name.localeCompare(b.name);
    })
    .map((node) => node.children ? { ...node, children: sortNodes(node.children) } : node);
  return sortNodes(root);
}

function collectFolders(nodes: FileTreeNode[], out: string[] = []): string[] {
  for (const node of nodes) {
    if (node.children) {
      out.push(node.path);
      collectFolders(node.children, out);
    }
  }
  return out;
}

function FileTree({
  nodes, depth = 0, expanded, onToggle, onOpen,
}: {
  nodes: FileTreeNode[];
  depth?: number;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onOpen: (file: string) => void;
}) {
  return (
    <div className={depth === 0 ? "space-y-0.5" : "space-y-0.5"}>
      {nodes.map((node) => {
        if (node.children) {
          const open = expanded.has(node.path);
          return (
            <div key={node.path}>
              <button
                type="button"
                onClick={() => onToggle(node.path)}
                style={{ paddingLeft: 6 + depth * 12 }}
                className="flex w-full items-center gap-1 rounded py-0.5 text-left text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                title={node.path}
              >
                <span className="w-3 shrink-0 text-[9px] text-slate-500">{open ? "▾" : "▸"}</span>
                <FolderOpen size={11} className="shrink-0 text-sky-400/80" />
                <span className="truncate">{node.name}</span>
              </button>
              {open && node.children.length > 0 && (
                <FileTree nodes={node.children} depth={depth + 1} expanded={expanded} onToggle={onToggle} onOpen={onOpen} />
              )}
            </div>
          );
        }
        return (
          <button
            key={node.path}
            type="button"
            onClick={() => node.file && onOpen(node.file)}
            style={{ paddingLeft: 18 + depth * 12 }}
            className="flex w-full items-center gap-1 rounded py-0.5 text-left text-[10px] text-slate-300 hover:bg-sky-500/10 hover:text-sky-200"
            title={node.file}
          >
            <FileCode2 size={10} className="shrink-0 text-slate-500" />
            <span className="truncate">{node.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function selectionChipLabel(element: ElementContext) {
  const attributes = element.attributes ?? {};
  const semantic = [attributes["aria-label"], attributes.title, attributes.alt, attributes.placeholder, attributes.name]
    .find((candidate) => typeof candidate === "string" && candidate.trim());
  const text = (element.text ?? "").trim().replace(/\s+/g, " ");
  const hint = String(semantic || text).trim().replace(/\s+/g, " ").slice(0, 42);
  const classes = (element.className ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => `.${name}`)
    .join("");
  const root = element.id ? `${element.tag}#${element.id}` : `${element.tag}${classes}` || element.selector;
  return hint ? `${root} · ${hint}` : root;
}

function selectionChipTitle(element: ElementContext) {
  const text = (element.text ?? "").trim().replace(/\s+/g, " ");
  return `${element.selector}${text ? ` — ${text}` : ""}`;
}

function shortModel(value: string) {
  return value.split("/").filter(Boolean).at(-1) ?? value;
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function createRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function App() {
  const startUrl =
    typeof window !== "undefined" && window.sourceBrowser?.startUrl
      ? window.sourceBrowser.startUrl
      : "http://localhost:8000/";
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [tabs, setTabs] = useState<BrowserTab[]>([{ id: "tab-1", title: "Nouvel onglet", url: startUrl }]);
  const [activeTabId, setActiveTabId] = useState("tab-1");
  const [address, setAddress] = useState(startUrl);
  const [previewError, setPreviewError] = useState('');
  const [missingProject, setMissingProject] = useState(false);
  const [reference, setReference] = useState({ key: '', image: '' });
  const [sessionSearch, setSessionSearch] = useState('');
  const [switching, setSwitching] = useState(false);
  const [mode, setMode] = useState("browse");
  const [inspectEnabled, setInspectEnabled] = useState(false);
  const [attached, setAttached] = useState(false);
  const [selection, setSelection] = useState<SelectionPayload | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [networkEntries, setNetworkEntries] = useState<Array<{ url: string; title: string; ts: number }>>([]);
  const [historyData, setHistoryData] = useState<HistoryData | null>(null);
  const [edits, setEdits] = useState<EditRecord[]>([]);
  const [skills, setSkills] = useState<SkillSummary[]>([]);
  const [skillsDir, setSkillsDir] = useState("");
  const [skillResult, setSkillResult] = useState<SkillSelectionResult | null>(null);
  const [manualSkillIds, setManualSkillIds] = useState<string[]>([]);
  const [skillContent, setSkillContent] = useState<{ id: string; content: string } | null>(null);
  const [instruction, setInstruction] = useState("");
  const [designContextPrompt, setDesignContextPrompt] = useState("");
  const [queuedMessages, setQueuedMessages] = useState<QueuedInstruction[]>([]);
  const [agent, setAgent] = useState("generic");
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [agentOutput, setAgentOutput] = useState("");
  const [agentSessions, setAgentSessions] = useState<AgentSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [sessionMessages, setSessionMessages] = useState<AgentMessageRecord[]>([]);
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentStopping, setAgentStopping] = useState(false);
  const [agentModels, setAgentModels] = useState<string[]>([]);
  const [agentModelDetails, setAgentModelDetails] = useState<Record<string, AgentModelInfo>>({});
  const [agentModelsLoading, setAgentModelsLoading] = useState(false);
  const [agentModelsError, setAgentModelsError] = useState<string | null>(null);
  const [hoveredModel, setHoveredModel] = useState<string | null>(null);
  const [model, setModel] = useState("");
  const [contextFiles, setContextFiles] = useState<string[]>([]);
  const [composerMenu, setComposerMenu] = useState<"agent" | "model" | null>(null);
  const [traceEvents, setTraceEvents] = useState<AgentTraceEvent[]>([]);
  const [patchNotice, setPatchNotice] = useState("");
  const [agentMeta, setAgentMeta] = useState<{
    agent?: string;
    command?: string;
    model?: string;
    mode?: string;
    projectRoot?: string;
    skills?: number;
  } | null>(null);
  const [testCommand, setTestCommand] = useState("npm test");
  const [testsOutput, setTestsOutput] = useState("");
  const [testsRunning, setTestsRunning] = useState(false);
  const [testsStatus, setTestsStatus] = useState<string>("");
  const [gitResult, setGitResult] = useState<{ status: string; diff: string; error?: string } | null>(null);
  const [gitLoading, setGitLoading] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>("console");
  const [bottomOpen, setBottomOpen] = useState(false);
  const [leftWidth, setLeftWidth] = useState(() => readStoredSize("sb.leftWidth", LEFT_SIDEBAR_DEFAULT, LEFT_SIDEBAR_MIN, LEFT_SIDEBAR_MAX));
  const [rightWidth, setRightWidth] = useState(() => readStoredSize("sb.rightWidth", RIGHT_SIDEBAR_DEFAULT, RIGHT_SIDEBAR_MIN, RIGHT_SIDEBAR_MAX));
  const [bottomHeight, setBottomHeight] = useState(() => readStoredSize("sb.bottomHeight", BOTTOM_PANEL_DEFAULT, BOTTOM_PANEL_MIN, BOTTOM_PANEL_MAX));
  const [leftTab, setLeftTab] = useState<LeftTab>("pages");
  const [headerMenu, setHeaderMenu] = useState<HeaderMenuId | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [designOpen, setDesignOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [cloneSourceType, setCloneSourceType] = useState<CloneSourceType>("url");
  const [cloneReferenceUrl, setCloneReferenceUrl] = useState(startUrl);
  const [cloneReferencePath, setCloneReferencePath] = useState("");
  const [cloneReferenceImage, setCloneReferenceImage] = useState<string | null>(null);
  const [cloneTargetTech, setCloneTargetTech] = useState("html-css");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectTemplate, setNewProjectTemplate] = useState("html-css");
  const [newProjectRoot, setNewProjectRoot] = useState("");
  const [newProjectCreating, setNewProjectCreating] = useState(false);
  const [projectFiles, setProjectFiles] = useState<string[]>([]);
  const [fileFilter, setFileFilter] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [viewportPreset, setViewportPreset] = useState("desktop");
  const [landscape, setLandscape] = useState(false);
  const [previewZoom, setPreviewZoom] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAgentLog, setShowAgentLog] = useState(false);
  const [projectRevision, setProjectRevision] = useState(0);
  const instructionInputRef = useRef<HTMLTextAreaElement | null>(null);

  const webviewRef = useRef<any>(null);
  const mainWebviewIdRef = useRef<number | null>(null);
  const activeTabIdRef = useRef(activeTabId);
  const modeRef = useRef(mode);
  const inspectEnabledRef = useRef(inspectEnabled);
  const cloneOpenRef = useRef(cloneOpen);
  const agentRequestRef = useRef<string | null>(null);
  const agentTranscriptRef = useRef<HTMLDivElement | null>(null);
  const testsRequestRef = useRef<string | null>(null);
  const tabsRef = useRef(tabs);
  const infoLoadedRef = useRef(false);
  const patchTimerRef = useRef<number | null>(null);
  const activeSessionIdRef = useRef<number | null>(null);
  const agentRunningRef = useRef(false);
  const queueRef = useRef<QueuedInstruction[]>([]);
  const sendToAgentRef = useRef<
    ((options?: { instructionOverride?: string; visualEdits?: EditRecord[]; designContextOverride?: string; fromQueue?: boolean }) => Promise<void>) | null
  >(null);

  activeTabIdRef.current = activeTabId;
  modeRef.current = mode;
  inspectEnabledRef.current = inspectEnabled;
  cloneOpenRef.current = cloneOpen;
  activeSessionIdRef.current = activeSessionId;

  useEffect(() => {
    const node = agentTranscriptRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [traceEvents, agentOutput, agentRunning, sessionMessages]);

  useEffect(() => {
    const el = instructionInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(Math.max(el.scrollHeight, 64), 220);
    el.style.height = `${next}px`;
  }, [instruction]);
  tabsRef.current = tabs;

  useEffect(() => {
    try {
      window.localStorage.setItem("sb.leftWidth", String(Math.round(leftWidth)));
      window.localStorage.setItem("sb.rightWidth", String(Math.round(rightWidth)));
      window.localStorage.setItem("sb.bottomHeight", String(Math.round(bottomHeight)));
    } catch {
      // stockage local indisponible : les tailles restent valables pour la session
    }
  }, [leftWidth, rightWidth, bottomHeight]);

  useEffect(() => {
    const onResize = () => {
      const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1400;
      const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 900;
      setLeftWidth((prev) => clampNumber(prev, LEFT_SIDEBAR_MIN, Math.max(LEFT_SIDEBAR_MIN, Math.min(LEFT_SIDEBAR_MAX, viewportWidth - rightWidth - 360))));
      setRightWidth((prev) => clampNumber(prev, RIGHT_SIDEBAR_MIN, Math.max(RIGHT_SIDEBAR_MIN, Math.min(RIGHT_SIDEBAR_MAX, viewportWidth - leftWidth - 360))));
      setBottomHeight((prev) => clampNumber(prev, BOTTOM_PANEL_MIN, Math.max(BOTTOM_PANEL_MIN, Math.min(BOTTOM_PANEL_MAX, viewportHeight - 180))));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [leftWidth, rightWidth]);

  const resizeLeftSidebar = useCallback((delta: number) => {
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1400;
    const max = Math.max(LEFT_SIDEBAR_MIN, Math.min(LEFT_SIDEBAR_MAX, viewportWidth - rightWidth - 360));
    setLeftWidth((prev) => clampNumber(prev + delta, LEFT_SIDEBAR_MIN, max));
  }, [rightWidth]);

  const resizeRightSidebar = useCallback((delta: number) => {
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1400;
    const max = Math.max(RIGHT_SIDEBAR_MIN, Math.min(RIGHT_SIDEBAR_MAX, viewportWidth - leftWidth - 360));
    setRightWidth((prev) => clampNumber(prev - delta, RIGHT_SIDEBAR_MIN, max));
  }, [leftWidth]);

  const resizeBottomPanel = useCallback((delta: number) => {
    const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 900;
    const max = Math.max(BOTTOM_PANEL_MIN, Math.min(BOTTOM_PANEL_MAX, viewportHeight - 180));
    setBottomHeight((prev) => clampNumber(prev - delta, BOTTOM_PANEL_MIN, max));
  }, []);

  const enqueueInstruction = useCallback((item: QueuedInstruction) => {
    const next = [...queueRef.current, item];
    queueRef.current = next;
    setQueuedMessages(next);
  }, []);

  const removeQueuedInstruction = useCallback((index: number) => {
    const next = queueRef.current.filter((_, currentIndex) => currentIndex !== index);
    queueRef.current = next;
    setQueuedMessages(next);
  }, []);

  const clearQueuedInstructions = useCallback(() => {
    queueRef.current = [];
    setQueuedMessages([]);
  }, []);

  const launchNextQueued = useCallback(() => {
    const next = queueRef.current.shift();
    if (!next) return;
    setQueuedMessages([...queueRef.current]);
    window.setTimeout(() => {
      void sendToAgentRef.current?.({
        instructionOverride: next.instruction,
        designContextOverride: next.designContext,
        visualEdits: next.visualEdits,
        fromQueue: true,
      });
    }, 150);
  }, []);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const referenceKey = JSON.stringify([activeSessionId, activeTab.url, viewportPreset, landscape, previewZoom]);
  const before = reference.key === referenceKey ? reference.image : '';
  const captureBefore = async () => {
    const image = await webviewRef.current.capturePage();
    if (image.isEmpty()) throw new Error('Capture vide');
    setReference({key: referenceKey, image: image.toDataURL()});
  };
  const api = typeof window !== "undefined" ? window.sourceBrowser : undefined;

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    setAgentModelsLoading(true);
    setAgentModelsError(null);
    setHoveredModel(null);
    setAgentModels([]);
    setAgentModelDetails({});
    setModel("");
    api
      .agentModels(agent)
      .then((result) => {
        if (cancelled) return;
        setAgentModels(result.models ?? []);
        setAgentModelDetails(result.details ?? {});
        setModel(result.selected ?? "");
        setAgentModelsLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setAgentModels([]);
          setAgentModelDetails({});
          setModel("");
          setAgentModelsError(errorMessage(err));
          setAgentModelsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, agent]);

  const refreshHistory = useCallback(async () => {
    if (!api) return;
    try {
      setHistoryData(await api.history());
    } catch {
      // best effort
    }
  }, [api]);

  const refreshGit = useCallback(async () => {
    if (!api) return;
    setGitLoading(true);
    try {
      const result = await api.gitDiff({});
      setGitResult(result);
    } catch (err) {
      setGitResult({ status: "", diff: "", error: errorMessage(err) });
    } finally {
      setGitLoading(false);
    }
  }, [api]);

  const refreshAgentSessions = useCallback(async () => {
    if (!api) return;
    try {
      const result = await api.agentSessions();
      setAgentSessions(result.sessions);
      setActiveSessionId((current) => result.currentSessionId ?? current);
    } catch {
      // historique des sessions best-effort
    }
  }, [api]);

  const openAgentSession = async (sessionId: number) => {
    if (!api || agentRunningRef.current || switching) return;
    setSwitching(true);
    try {
      const result = await api.agentSessionSelect(sessionId);
      setMissingProject(!!result.missingProject);
      if (result.missingProject) {
        setProjectFiles([]);
        setProject(null);
      } else if (result.projectRoot) {
        const [switched, files] = await Promise.all([api.detectProject(), api.projectFiles()]);
        applyProjectPayload({...switched, files: files.files});
      }
      setSessionSearch('');
      setSelection(null);
      setEdits([...result.edits].reverse());
      setPreviewError(result.missingProject ? 'Le dossier de cette conversation est introuvable. Rétablissez-le puis réessayez.' : '');
      const restoredTab: BrowserTab = {
        id: result.tabId || `tab-session-${result.sessionId}`,
        title: result.title || "Conversation",
        url: result.url || 'about:blank',
        projectRoot: result.projectRoot ?? project?.projectRoot,
        sessionId: result.sessionId,
      };
      setTabs([restoredTab]);
      setActiveTabId(restoredTab.id);
      setAddress(result.url || '');
      setActiveSessionId(result.sessionId);
      setAgentSessions(result.sessions);
      setSessionMessages(result.messages);
      setAgentOutput("");
      setTraceEvents([]);
      setAgentMeta(null);
      setComposerMenu(null);
      setDesignContextPrompt("");
      clearQueuedInstructions();
      setError(null);
      const latest = [...(result.messages ?? [])].reverse().find((message) => message.agent);
      if (latest?.agent && agents.some((entry) => entry.id === latest.agent)) {
        setAgent(latest.agent);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSwitching(false);
    }
  };

  const newAgentConversation = async () => {
    if (!api || agentRunning) return;
    try {
      const current = tabsRef.current.find((tab) => tab.id === activeTabIdRef.current);
      const result = await api.agentSessionNew({
        title: current?.title || "Nouvelle conversation",
        url: '',
        tabId: current?.id || null,
      });
      const activeId = activeTabIdRef.current;
      setTabs((prev) => prev.map((tab) => tab.id === activeId ? {
        ...tab,
        sessionId: result.sessionId,
        projectRoot: result.projectRoot ?? tab.projectRoot ?? project?.projectRoot,
      } : tab));
      setActiveSessionId(result.sessionId);
      setAgentSessions(result.sessions);
      setSessionMessages([]);
      setAgentOutput("");
      setTraceEvents([]);
      setAgentMeta(null);
      setComposerMenu(null);
      setDesignContextPrompt("");
      clearQueuedInstructions();
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const finishAgentRun = useCallback(
    async (requestId: string | null, result: { ok: boolean; code?: number; canceled?: boolean; timedOut?: boolean }) => {
      if (!requestId || requestId !== agentRequestRef.current) return;
      agentRequestRef.current = null;
      agentRunningRef.current = false;
      setAgentRunning(false);
      setAgentStopping(false);
      const canceled = Boolean(result.canceled);
      const failed = !result.ok && !canceled;
      if (failed) {
        setError(
          result.timedOut
            ? "L'agent a dépassé le délai maximal et a été interrompu."
            : `L'agent a échoué (code ${result.code ?? "inconnu"}). Consultez le journal de l'agent.`,
        );
      }
      refreshHistory();
      refreshAgentSessions();
      const sessionId = activeSessionIdRef.current;
      if (api && sessionId) {
        try {
          const synced = await api.agentSessionSelect(sessionId);
          if (activeSessionIdRef.current === sessionId && agentRequestRef.current === null) {
            setSessionMessages(synced.messages ?? []);
            setAgentSessions(synced.sessions ?? []);
            setAgentOutput("");
            setTraceEvents([]);
            setAgentMeta(null);
          }
        } catch {
          // en cas d'échec de synchronisation, le transcript courant reste affiché
        }
      }
      launchNextQueued();
    },
    [api, refreshHistory, refreshAgentSessions, launchNextQueued],
  );

  useEffect(() => {
    if (!api) {
      setError("API Electron indisponible : lancez l'application via Electron.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    const offs = [
      api.onSelection((payload) => {
        setSelection(payload);
        refreshHistory();
      }),
      api.onInspectMode((payload) => setInspectEnabled(Boolean(payload.enabled))),
      api.onConsoleMessage((entry) => {
        setConsoleEntries((prev) => [...prev.slice(-299), entry]);
      }),
      api.onEditsUpdate((list) => setEdits(list)),
      api.onAgentOutput((payload) => {
        if (payload.requestId === agentRequestRef.current) {
          if (payload.stream === "stderr" && payload.text && payload.text.trim()) {
            const errorEvent: AgentTraceEvent = {
              id: `${payload.requestId}-stderr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              requestId: payload.requestId,
              kind: "error",
              title: "Erreur de l'agent",
              detail: payload.text.trim(),
              status: "error",
              timestamp: Date.now(),
            };
            setTraceEvents((prev) => [...prev.slice(-199), errorEvent]);
          } else if (payload.text) {
            setAgentOutput((prev) => prev + payload.text);
          }
          if (payload.command || payload.agent || payload.model || payload.mode || payload.projectRoot || typeof payload.skills === "number") {
            setAgentMeta((prev) => ({
              agent: payload.agent ?? prev?.agent,
              command: payload.command ?? prev?.command,
              model: payload.model ?? prev?.model,
              mode: payload.mode ?? prev?.mode,
              projectRoot: payload.projectRoot ?? prev?.projectRoot,
              skills: typeof payload.skills === "number" ? payload.skills : prev?.skills,
            }));
          }
        }
      }),
      api.onAgentDone((payload) => {
        finishAgentRun(payload.requestId, payload);
      }),
      api.onAgentTrace((payload) => {
        if (payload.requestId === agentRequestRef.current) {
          setTraceEvents((prev) => [...prev.slice(-199), payload.event]);
        }
      }),
      api.onPreviewPatched((payload) => {
        if (!payload.files?.length) return;
        api.projectFiles().then((next) => { if (!cancelled) setProjectFiles(next.files ?? []); }).catch(() => undefined);
        setProjectRevision((value) => value + 1);
        const files = payload.files;
        const names = files.slice(0, 3).join(", ");
        const suffix = files.length > 3 ? ` +${files.length - 3}` : "";
        setPatchNotice(
          payload.ok
            ? `Mise à jour partielle : ${names}${suffix}`
            : `Actualisation partielle impossible : ${payload.error ?? "erreur"}`,
        );
        if (patchTimerRef.current) window.clearTimeout(patchTimerRef.current);
        patchTimerRef.current = window.setTimeout(() => setPatchNotice(""), 4500);
      }),
      api.onTestsOutput((payload) => {
        if (payload.requestId === testsRequestRef.current) {
          setTestsOutput((prev) => prev + payload.text);
        }
      }),
      api.onTestsDone((payload) => {
        if (payload.requestId === testsRequestRef.current) {
          setTestsRunning(false);
          setTestsStatus(payload.ok ? "Tests réussis" : `Échec (code ${payload.code})`);
        }
      }),
    ];

    (async () => {
      try {
        const [appInfo, projectInfo, skillsInfo, agentInfo, history, files, sessionsInfo] = await Promise.all([
          api.appInfo(),
          api.detectProject(),
          api.skillsList(),
          api.agentList(),
          api.history(),
          api.projectFiles(),
          api.agentSessions(),
        ]);
        if (cancelled) return;
        setInfo(appInfo);
        setProject(projectInfo);
        setTabs((prev) => prev.map((tab, index) => index === 0 && !tab.projectRoot ? { ...tab, projectRoot: projectInfo.projectRoot, sessionId: sessionsInfo.currentSessionId } : tab));
        setSkills(skillsInfo.skills);
        setSkillsDir(skillsInfo.skillsDir);
        setAgents(agentInfo.agents);
        if (agentInfo.defaultAgent) setAgent(agentInfo.defaultAgent);
        setTestCommand(projectInfo.defaultTestCommand);
        setHistoryData(history);
        setAgentSessions(sessionsInfo.sessions);
        setActiveSessionId(sessionsInfo.currentSessionId);
        setProjectFiles(files.files);
        infoLoadedRef.current = true;
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      for (const off of offs) off?.();
    };
  }, [api, finishAgentRun]);

  useEffect(() => {
    const view = webviewRef.current;
    if (!view) return;

    const onDomReady = async () => {
      try {
        const id = view.getWebContentsId();
        if (!id) return;
        mainWebviewIdRef.current = id;
        await api?.attachWebview(id);
        if (view !== webviewRef.current) return;
        await api?.setActiveWebview(id);
        view.setZoomFactor(desktopZoomRef.current);
        setAttached(true);
        if (!cloneOpenRef.current && ((modeRef.current !== "browse" && modeRef.current !== "flutter") || inspectEnabledRef.current)) {
          await api?.inspectEnable();
          setInspectEnabled(true);
        }
      } catch (err) {
        setError(errorMessage(err));
      }
    };

    const syncTab = (url: string, title?: string) => {
      if (view !== webviewRef.current) return;
      setPreviewError('');
      const activeId = activeTabIdRef.current;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeId ? { ...tab, url: url || tab.url, title: title?.trim() || tab.title } : tab,
        ),
      );
      if (url) setAddress(url === 'about:blank' ? '' : url);
      setNetworkEntries((prev) => {
        const next = [...prev, { url, title: title ?? "", ts: Date.now() }];
        return next.slice(-100);
      });
    };

    const onNavigate = (event: any) => syncTab(event.url);
    const onInPage = (event: any) => syncTab(event.url);
    const onTitle = (event: any) => {
      const title = event.title ?? "";
      const activeId = activeTabIdRef.current;
      setTabs((prev) => prev.map((tab) => (tab.id === activeId ? { ...tab, title: title || tab.title } : tab)));
      setNetworkEntries((prev) => {
        if (!prev.length) return prev;
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], title };
        return next;
      });
    };

    let attachedOnce = false;
    const tryAttach = () => {
      if (attachedOnce) return;
      try {
        const id = typeof view.getWebContentsId === "function" ? view.getWebContentsId() : 0;
        if (id > 0) {
          attachedOnce = true;
          void onDomReady();
        }
      } catch {
        // le webview n'est pas encore prêt
      }
    };
    const onReadyEvent = () => {
      attachedOnce = true;
      void onDomReady();
    };
    view.addEventListener("dom-ready", onReadyEvent);
    tryAttach();
    const attachRetry = window.setInterval(tryAttach, 200);
    const onFailed = (event: any) => {
      if (event.isMainFrame === false || event.errorCode === -3 || view !== webviewRef.current) return;
      setPreviewError(event.validatedURL?.startsWith('file:') ? 'Le fichier de cette interface a été déplacé ou supprimé.' : 'La page ne répond pas. Vérifiez l’adresse ou démarrez le serveur du projet.');
    };
    view.addEventListener('did-fail-load', onFailed);
    view.addEventListener("did-navigate", onNavigate);
    view.addEventListener("did-navigate-in-page", onInPage);
    view.addEventListener("page-title-updated", onTitle);
    return () => {
      window.clearInterval(attachRetry);
      view.removeEventListener('did-fail-load', onFailed);
      view.removeEventListener("dom-ready", onReadyEvent);
      view.removeEventListener("did-navigate", onNavigate);
      view.removeEventListener("did-navigate-in-page", onInPage);
      view.removeEventListener("page-title-updated", onTitle);
    };
  }, [api, activeTabId]);

  useEffect(() => {
    if (!api) return;
    const task =
      instruction.trim() ||
      (selection
        ? selection.count > 1
          ? `inspecter les ${selection.count} éléments sélectionnés (${selection.context.tag} ${selection.context.selector} et ${selection.count - 1} autre(s))`
          : `inspecter l'élément ${selection.context.tag} ${selection.context.selector}`
        : "");
    if (!task) {
      setSkillResult(null);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .skillsSelect({
          task,
          mode,
          framework: project?.framework,
          agent,
          selection: Boolean(selection),
          hasDiff: Boolean(gitResult?.status),
          limit: 5,
        })
        .then(setSkillResult)
        .catch((err) => setError(errorMessage(err)));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [api, instruction, mode, project?.framework, agent, selection, gitResult?.status]);

  const toggleInspect = async (next?: boolean) => {
    if (!api) return;
    const target = next ?? !inspectEnabled;
    try {
      if (target) {
        await api.inspectEnable();
        setInspectEnabled(true);
      } else {
        await api.inspectDisable();
        setInspectEnabled(false);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleModeChange = async (nextMode: string) => {
    setMode(nextMode);
    if (!attached) return;
    const shouldInspect = nextMode !== "browse" && nextMode !== "flutter";
    try {
      if (shouldInspect) {
        await api?.inspectEnable();
        setInspectEnabled(true);
      } else {
        await api?.inspectDisable();
        setInspectEnabled(false);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const activateCloneTarget = useCallback(
    async (view: any) => {
      if (!api || !view) return;
      try {
        const id = view.getWebContentsId();
        await api.attachWebview(id);
        await api.setActiveWebview(id);
        setAttached(true);
        if ((modeRef.current !== "browse" && modeRef.current !== "flutter") || inspectEnabledRef.current) {
          await api.inspectEnable();
          setInspectEnabled(true);
        }
      } catch (err) {
        setError(errorMessage(err));
      }
    },
    [api],
  );

  const deactivateCloneTarget = useCallback(async () => {
    if (!api) return;
    const mainId = webviewRef.current?.getWebContentsId?.() ?? mainWebviewIdRef.current;
    if (!mainId) return;
    try {
      await api.setActiveWebview(mainId);
      if ((modeRef.current !== "browse" && modeRef.current !== "flutter") || inspectEnabledRef.current) {
        await api.inspectEnable();
        setInspectEnabled(true);
      } else {
        await api.inspectDisable();
        setInspectEnabled(false);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [api]);

  const closeCloneStudio = useCallback(() => {
    setCloneOpen(false);
    void deactivateCloneTarget();
  }, [deactivateCloneTarget]);

  const addDesignPrompt = useCallback((prompt: string) => {
    if (!prompt.trim()) return;
    // Le contexte Design Library est injecté dans le prompt agent sans être
    // affiché dans le compositeur ni dans l'instruction visible.
    setDesignContextPrompt(prompt);
    setDesignOpen(false);
    setError(null);
  }, []);

  const cloneDesignResource = useCallback((resource: DesignResource) => {
    if (!resource.url) return;
    const isFigma = /figma\.com/i.test(resource.url);
    const tech = resource.technologies.map((entry) => entry.toLowerCase()).join(" ");
    setCloneSourceType(isFigma ? "figma" : "url");
    setCloneReferenceUrl(resource.url);
    setCloneReferencePath("");
    setCloneReferenceImage(null);
    setCloneTargetTech(
      tech.includes("flutter")
        ? "flutter"
        : tech.includes("svelte")
          ? "svelte"
          : tech.includes("vue")
            ? "vue"
            : tech.includes("react")
              ? "react-tailwind"
              : "html-css",
    );
    setDesignOpen(false);
    setLeftTab("clone");
    setCloneOpen(true);
  }, []);

  const navigateTo = (raw?: string) => {
    let url = (raw ?? address).trim();
    if (!url) return;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
      url = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(url) ? `http://${url}` : `https://${url}`;
    }
    const activeId = activeTabIdRef.current;
    setAddress(url);
    setTabs((prev) => prev.map((tab) => (tab.id === activeId ? { ...tab, url } : tab)));
  };

  const applyProjectPayload = (result: {
    projectRoot: string;
    framework: string;
    defaultTestCommand: string;
    files: string[];
    project?: ProjectInfo;
  }) => {
    setMissingProject(false);
    setPreviewError('');
    setEdits([]);
    setConsoleEntries([]);
    setNetworkEntries([]);
    setFileFilter('');
    setProject(result.project ?? {
      projectRoot: result.projectRoot,
      framework: result.framework,
      defaultTestCommand: result.defaultTestCommand,
    });
    setProjectFiles(result.files ?? []);
    setTestCommand(result.defaultTestCommand);
    setInfo((prev) => (prev ? { ...prev, projectRoot: result.projectRoot } : prev));
    setGitResult(null);
    setManualSkillIds([]);
    setSkillContent(null);
    setContextFiles([]);
    setComposerMenu(null);
    setSelection(null);
  };

  const activateTab = async (tab: BrowserTab) => {
    if (!api) return;
    const currentRoot = project?.projectRoot ?? info?.projectRoot;
    if (tab.projectRoot && currentRoot && tab.projectRoot !== currentRoot) {
      const switched = await api.switchProject({ projectRoot: tab.projectRoot });
      applyProjectPayload(switched);
    }
    if (tab.sessionId) {
      const result = await api.agentSessionSelect(tab.sessionId);
      setEdits([...result.edits].reverse());
      setActiveSessionId(result.sessionId);
      setAgentSessions(result.sessions ?? []);
      setSessionMessages(result.messages ?? []);
      setAgentOutput("");
      setTraceEvents([]);
      setAgentMeta(null);
      setDesignContextPrompt("");
      clearQueuedInstructions();
      setError(null);
    }
  };

  const addTab = async () => {
    if (agentRunning) {
      setError("Arrêtez l'agent avant d'ouvrir un nouvel onglet.");
      return;
    }
    const id = `tab-${Date.now()}`;
    const currentRoot = project?.projectRoot ?? info?.projectRoot;
    if (!api) {
      const tab: BrowserTab = { id, title: "Nouvel onglet", url: startUrl, projectRoot: currentRoot };
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(id);
      setAddress(tab.url);
      return;
    }
    try {
      const result = await api.agentSessionNew({ title: "Nouvel onglet", url: startUrl, tabId: id });
      const tab: BrowserTab = {
        id, title: "Nouvel onglet", url: startUrl,
        projectRoot: result.projectRoot ?? currentRoot,
        sessionId: result.sessionId,
      };
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(id);
      setAddress(tab.url);
      setActiveSessionId(result.sessionId);
      setAgentSessions(result.sessions ?? []);
      setSessionMessages([]);
      setAgentOutput("");
      setTraceEvents([]);
      setAgentMeta(null);
      setSelection(null);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const closeTab = (id: string) => {
    if (agentRunning) return;
    const current = tabsRef.current;
    if (current.length === 1) return;
    const next = current.filter((tab) => tab.id !== id);
    setTabs(next);
    if (id === activeTabIdRef.current) {
      const fallback = next[next.length - 1];
      setActiveTabId(fallback.id);
      setAddress(fallback.url);
      setSelection(null);
      void activateTab(fallback).catch((err) => setError(errorMessage(err)));
    }
  };

  const selectTab = (id: string) => {
    if (agentRunning) return;
    const tab = tabsRef.current.find((item) => item.id === id);
    if (!tab) return;
    setActiveTabId(id);
    setAddress(tab.url);
    setSelection(null);
    void activateTab(tab).catch((err) => setError(errorMessage(err)));
  };

  const chooseProject = async () => {
    if (!api || agentRunning) return;
    try {
      const result = await api.chooseProject();
      if (result.canceled || !result.projectRoot) return;
      applyProjectPayload({
        projectRoot: result.projectRoot,
        framework: result.framework ?? "unknown",
        defaultTestCommand: result.defaultTestCommand ?? "npm test",
        files: result.files ?? [],
      });
      const newTabId = `tab-${Date.now()}`;
      const selectedTab: BrowserTab = {
        id: newTabId,
        title: basename(result.projectRoot),
        url: result.entryUrl || 'about:blank',
        projectRoot: result.projectRoot,
        sessionId: result.sessionId ?? null,
      };
      setTabs([selectedTab]);
      setActiveTabId(newTabId);
      setAddress(selectedTab.url);
      if (result.sessionId) {
        setActiveSessionId(result.sessionId);
        setAgentSessions(result.sessions ?? []);
        setSessionMessages([]);
        setAgentOutput("");
        setTraceEvents([]);
        setAgentMeta(null);
      }
      refreshHistory();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const openNewProjectModal = async () => {
    setNewProjectName("");
    setNewProjectTemplate("html-css");
    try {
      const result = await api?.projectDefaultRoot();
      setNewProjectRoot(result?.projectsRoot ?? "");
    } catch {
      setNewProjectRoot("");
    }
    setNewProjectOpen(true);
  };

  const chooseProjectWorkspace = async () => {
    if (!api) return;
    try {
      const result = await api.projectPickDirectory({ defaultPath: newProjectRoot || undefined });
      if (!result.canceled && result.path) setNewProjectRoot(result.path);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const createNewProject = async () => {
    if (!api || !newProjectName.trim()) {
      setError("Saisissez un nom de projet.");
      return;
    }
    setNewProjectCreating(true);
    setError(null);
    try {
      const tabId = `tab-${Date.now()}`;
      const result = await api.createProject({
        name: newProjectName.trim(),
        template: newProjectTemplate,
        parentDir: newProjectRoot || undefined,
        tabId,
      });
      const tab: BrowserTab = {
        id: tabId,
        title: result.name ?? newProjectName.trim(),
        url: result.entryUrl || startUrl,
        projectRoot: result.projectRoot,
        sessionId: result.sessionId,
      };
      applyProjectPayload(result);
      setTabs([tab]);
      setActiveTabId(tabId);
      setAddress(tab.url);
      setActiveSessionId(result.sessionId);
      setAgentSessions(result.sessions ?? []);
      setSessionMessages([]);
      setAgentOutput("");
      setTraceEvents([]);
      setAgentMeta(null);
      setNewProjectOpen(false);
      refreshHistory();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setNewProjectCreating(false);
    }
  };

  const applyStyle = async (property: string, value: string) => {
    if (!api || !selection?.context.selector || !value.trim()) return;
    try {
      if (!before) await captureBefore().catch(() => undefined);
      await api.applyStyle({ selector: selection.context.selector, property, value: value.trim() });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const sendToAgent = async (options?: { instructionOverride?: string; visualEdits?: EditRecord[]; designContextOverride?: string; fromQueue?: boolean; skipSelection?: boolean }) => {
    if (!api) return;
    const overrideText = options?.instructionOverride?.trim() ?? "";
    if (agentRunningRef.current && !options?.fromQueue) {
      const queuedText = overrideText || instruction.trim();
      if (!queuedText) {
        setError("Saisissez une instruction à ajouter à la file d'attente.");
        return;
      }
      enqueueInstruction({
        instruction: queuedText,
        designContext: options?.designContextOverride ?? designContextPrompt,
        visualEdits: options?.visualEdits,
      });
      setInstruction("");
      setDesignContextPrompt("");
      setError(null);
      return;
    }
    if (agentRunningRef.current) return;
    const activeSelection = options?.skipSelection ? null : selection;
    const selectionElements = activeSelection?.elements?.length ? activeSelection.elements : activeSelection?.context ? [activeSelection.context] : [];
    const task =
      overrideText ||
      instruction.trim() ||
      (activeSelection?.context
        ? selectionElements.length > 1
          ? `Analyse et améliore les ${selectionElements.length} éléments sélectionnés (${selectionElements.map((element) => `${element.tag} ${element.selector}`).join(", ")}) en respectant les compétences sélectionnées.`
          : `Analyse et améliore l'élément ${activeSelection.context.tag} (${activeSelection.context.selector}) en respectant les compétences sélectionnées.`
        : "");
    if (!task) {
      setError("Saisissez une instruction ou sélectionnez un élément dans la page.");
      return;
    }
    const agentInfo = agents.find((entry) => entry.id === agent);
    if (agent !== "generic" && agentInfo && !agentInfo.available) {
      const detected = agents
        .filter((entry) => entry.available && entry.id !== "generic")
        .map((entry) => AGENT_LABELS[entry.id] ?? entry.id);
      setError(
        `${AGENT_LABELS[agent] ?? agent} est introuvable dans le PATH. Agents détectés : ${detected.length ? detected.join(", ") : "aucun"}.`,
      );
      return;
    }
    setError(null);
    setAgentStopping(false);
    setComposerMenu(null);
    const submittedInstruction = overrideText || instruction;
    if (!options?.fromQueue) setInstruction("");
    const requestId = createRequestId();
    agentRequestRef.current = requestId;
    agentRunningRef.current = true;
    setAgentRunning(true);
    setAgentOutput("");
    setTraceEvents([]);
    setAgentMeta({ agent, model, mode, skills: agentSkills.length });
    const cloneContext = cloneOpen
      ? `[Contexte Clone Studio]\nSource de référence: ${cloneSourceType} (${cloneReferencePath || cloneReferenceUrl || "référence"})\nTechnologie cible: ${cloneTargetTech}\nProjet cible: ${project?.projectRoot ?? info?.projectRoot ?? ""}\nURL cible: ${activeTab?.url ?? startUrl}\nMission: reconstruis fidèlement l'interface de la référence dans le projet cible. Crée réellement les fichiers (HTML/CSS/JS ou composants) et l'architecture nécessaires, puis vérifie le rendu. Ne te limite pas à une analyse. Télécharge toutes les ressources (CSS, JS, images, polices, vendor) directement dans le dossier du projet cible, par exemple assets/. N'utilise jamais /tmp ni un chemin externe au projet.`
      : "";
    const pendingDesignContext = options?.designContextOverride ?? (designContextPrompt ? `${designContextPrompt}\n${cloneContext}` : cloneContext);
    const payload = {
      agent,
      instruction: task,
      context: activeSelection?.context ?? null,
      elements: selectionElements,
      skills: agentSkills,
      files: contextFiles,
      visualEdits: options?.visualEdits ?? [],
      model,
      mode,
      requestId,
      designContext: pendingDesignContext,
      tabUrl: activeTab?.url || address,
      tabTitle: activeTab?.title || "",
    };
    try {
      const result = await api.agentSend(payload);
      if (!options?.fromQueue) setDesignContextPrompt("");
      finishAgentRun(requestId, result);
    } catch (err) {
      if (!options?.fromQueue) {
        setDesignContextPrompt(pendingDesignContext);
        setInstruction((current) => current || submittedInstruction);
      }
      if (agentRequestRef.current === requestId) {
        agentRequestRef.current = null;
        agentRunningRef.current = false;
        setAgentRunning(false);
        setAgentStopping(false);
        setError(errorMessage(err));
        launchNextQueued();
      }
    }
  };
  sendToAgentRef.current = sendToAgent;

  const sendEditsToAgent = async () => {
    if (!context) return;
    const latestByProperty = new Map<string, EditRecord>();
    for (const edit of selectionEdits) {
      if (!latestByProperty.has(edit.property)) latestByProperty.set(edit.property, edit);
    }
    const visualEdits = [...latestByProperty.values()];
    if (!visualEdits.length) {
      setError("Aucune modification visuelle enregistrée pour cet élément.");
      return;
    }
    const instructionLines = [
      instruction.trim(),
      `Implémente dans le code source les modifications visuelles suivantes pour l'élément ${context.tag} (${context.selector}) afin qu'elles restent après rechargement :`,
      ...visualEdits.map((edit) => `- ${edit.property}: ${edit.value}`),
    ].filter(Boolean);
    const task = instructionLines.join("\n");
    setInstruction(task);
    await sendToAgent({ instructionOverride: task, visualEdits });
  };

  const stopAgent = async () => {
    if (!api || !agentRunning || agentStopping) return;
    const requestId = agentRequestRef.current;
    if (!requestId) {
      agentRunningRef.current = false;
      setAgentRunning(false);
      setAgentStopping(false);
      launchNextQueued();
      return;
    }
    setAgentStopping(true);
    try {
      const result = await api.agentCancel(requestId);
      if (!result.ok) {
        finishAgentRun(requestId, { ok: false, code: -1, canceled: true });
      }
    } catch (err) {
      setAgentStopping(false);
      setError(errorMessage(err));
    }
  };

  const toggleContextFile = (file: string) => {
    setContextFiles((prev) => (prev.includes(file) ? prev.filter((item) => item !== file) : [...prev, file]));
  };

  const pickContextFiles = async () => {
    if (!api) return;
    try {
      const result = await api.pickFiles();
      if (result.canceled || !result.filePaths?.length) return;
      setContextFiles((prev) => [...new Set([...prev, ...result.filePaths])]);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const pickCloneReference = async () => {
    if (!api) return;
    try {
      const result = await api.pickFiles();
      if (result.canceled || !result.filePaths?.length) return;
      const file = result.filePaths[0];
      setCloneReferencePath(file);
      if (/\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file)) {
        const data = await api.readDataUrl(file);
        if (data.ok) {
          setCloneReferenceImage(data.dataUrl);
          setCloneSourceType("image");
        }
      } else {
        setCloneReferenceImage(null);
        if (/\.zip$/i.test(file)) setCloneSourceType("zip");
        else if (/\.(html?|css)$/i.test(file)) setCloneSourceType("html");
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const chooseModel = async (nextModel: string) => {
    setModel(nextModel);
    try {
      await api?.agentSetModel(agent, nextModel);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const rotateViewport = () => {
    if (!activePreset) return;
    setLandscape((prev) => !prev);
    setPreviewZoom(null);
  };

  const changeZoom = (delta: number) => {
    setPreviewZoom(Math.max(25, Math.min(200, previewZoomPercent + delta)));
  };

  const runTests = async () => {
    if (!api || !testCommand.trim() || testsRunning) return;
    const requestId = createRequestId();
    testsRequestRef.current = requestId;
    setTestsOutput("");
    setTestsStatus("Exécution…");
    setTestsRunning(true);
    try {
      await api.runTests({ command: testCommand.trim(), requestId });
    } catch (err) {
      setTestsRunning(false);
      setError(errorMessage(err));
    }
  };

  const openSkill = async (id: string) => {
    if (!api) return;
    try {
      setSkillContent(await api.skillsShow(id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const toggleManualSkill = (id: string) => {
    setManualSkillIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    openSkill(id);
  };

  const suggestedSkillIds = useMemo(
    () => new Set((skillResult?.selected ?? []).map((entry) => entry.skill)),
    [skillResult],
  );

  const agentSkills = useMemo(() => {
    const manualSet = new Set(manualSkillIds);
    const manual = manualSkillIds.map((skill) => ({ skill, reason: "Sélection manuelle" }));
    const suggested = (skillResult?.selected ?? [])
      .filter((entry) => !manualSet.has(entry.skill))
      .slice(0, 3)
      .map((entry) => ({ skill: entry.skill, reason: entry.reasons[0] }));
    return [...manual, ...suggested];
  }, [manualSkillIds, skillResult]);

  const filteredFiles = useMemo(() => {
    if (!fileFilter.trim()) return projectFiles;
    const needle = fileFilter.toLowerCase();
    return projectFiles.filter((file) => file.toLowerCase().includes(needle));
  }, [fileFilter, projectFiles]);

  const cloneDisplayUrl = useMemo(() => {
    const root = project?.projectRoot ?? info?.projectRoot ?? "";
    const reference = cloneReferenceUrl.trim();
    const activeUrl = activeTab?.url && activeTab.url !== "about:blank" ? activeTab.url : "";
    const isLocalActive = Boolean(activeUrl) && (
      /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(activeUrl) ||
      (root && activeUrl.startsWith(`file://${root.replace(/\\/g, "/")}`))
    );
    if (activeUrl && activeUrl !== reference && isLocalActive) return activeUrl;
    if (root) {
      const entry = projectFiles.find((file) => /^index\.html?$/i.test(file))
        ?? projectFiles.find((file) => /\.html?$/i.test(file));
      if (entry) return localProjectFileUrl(root, entry);
    }
    return activeUrl && activeUrl !== reference ? activeUrl : "";
  }, [activeTab?.url, cloneReferenceUrl, info?.projectRoot, project?.projectRoot, projectFiles]);

  const sortedAgentSessions = useMemo(
    () => agentSessions.filter(s => `${s.title} ${s.lastInstruction} ${s.projectRoot ?? ''}`.toLowerCase().includes(sessionSearch.toLowerCase())).sort((a, b) => {
      const ta = new Date(a.lastMessageAt ?? a.updatedAt).getTime();
      const tb = new Date(b.lastMessageAt ?? b.updatedAt).getTime();
      return tb - ta || b.id - a.id;
    }),
    [agentSessions, sessionSearch],
  );
  const fileTree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);
  useEffect(() => {
    setExpandedFolders(new Set(collectFolders(fileTree)));
  }, [fileTree]);

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const openProjectFile = (file: string) => {
    const root = project?.projectRoot ?? info?.projectRoot;
    if (!root) return;
    const url = localProjectFileUrl(root, file);
    const activeId = activeTabIdRef.current;
    setTabs((prev) => prev.map((tab) => tab.id === activeId ? { ...tab, url, title: basename(file) } : tab));
    setAddress(url);
  };

  const activePreset = VIEWPORT_PRESETS[viewportPreset];
  const deviceSize = activePreset
    ? landscape
      ? { width: activePreset.height, height: activePreset.width }
      : { width: activePreset.width, height: activePreset.height }
    : null;
  // Rendu 1:1 par défaut : réduire un <webview> par transform: scale() force
  // une rastérisation puis un étirement bitmap, ce qui rend l'interface floue.
  const previewScale = (previewZoom ?? 100) / 100;
  const desktopZoomRef = useRef(1);
  desktopZoomRef.current = deviceSize ? 1 : previewScale;
  useEffect(() => {
    if (!attached) return;
    try { webviewRef.current?.setZoomFactor(desktopZoomRef.current); } catch { /* dom-ready */ }
  }, [attached, previewScale, viewportPreset]);
  const previewZoomPercent = Math.round(previewScale * 100);
  const context: ElementContext | null = selection?.context ?? null;
  const selectedElements = selection?.elements?.length ? selection.elements : context ? [context] : [];
  const selectionEdits = useMemo(
    () => (context ? edits.filter((edit) => edit.selector === context.selector) : []),
    [context, edits],
  );
  const isRunningAgent = agentRunning;
  const hoveredModelInfo = hoveredModel ? agentModelDetails[hoveredModel] : undefined;

  const bottomTabs: Array<{ id: BottomTab; label: string; icon: any; count?: number }> = [
    { id: "console", label: "Console", icon: Terminal, count: consoleEntries.length },
    { id: "network", label: "Network", icon: Network, count: networkEntries.length },
    { id: "dom", label: "DOM", icon: Code2 },
    { id: "git", label: "Git Diff", icon: GitBranch },
    { id: "tests", label: "Tests", icon: FlaskConical },
    { id: "skills", label: "Compétences", icon: Sparkles, count: skills.length },
  ];

  const leftTabs: Array<{ id: LeftTab; label: string; icon: any }> = [
    { id: "pages", label: "Pages", icon: Globe },
    { id: "files", label: "Fichiers", icon: FileCode2 },
    { id: "history", label: "Historique", icon: History },
    { id: "clone", label: "Clone Studio", icon: Layers },
    { id: "design", label: "Design Library", icon: LayoutGrid },
    { id: "widgets", label: "Widget Factory", icon: Blocks },
  ];
  const activeLeftTab = leftTabs.find((tab) => tab.id === leftTab) ?? leftTabs[0];

  const runMenuAction = (action: () => void) => () => {
    setHeaderMenu(null);
    action();
  };
  const headerMenus: Array<{ id: HeaderMenuId; label: string; items: HeaderMenuItem[] }> = [
    {
      id: "file",
      label: "File",
      items: [
        { label: "Nouvel onglet", onSelect: () => { void addTab(); } },
        { label: "Nouveau projet…", onSelect: () => { void openNewProjectModal(); } },
        { label: "Changer de projet…", onSelect: chooseProject },
        { separator: true },
        {
          label: "Fermer l'onglet",
          shortcut: "Ctrl+W",
          disabled: tabs.length <= 1,
          onSelect: () => closeTab(activeTab.id),
        },
        { label: "Recharger la page", shortcut: "Ctrl+R", onSelect: () => webviewRef.current?.reload() },
        { separator: true },
        { label: "Quitter", shortcut: "Alt+F4", onSelect: () => api?.windowControl("close") },
      ],
    },
    {
      id: "edit",
      label: "Edit",
      items: [
        { label: "Annuler", shortcut: "Ctrl+Z", onSelect: () => api?.editCommand("undo") },
        { label: "Rétablir", shortcut: "Ctrl+Maj+Z", onSelect: () => api?.editCommand("redo") },
        { separator: true },
        { label: "Couper", shortcut: "Ctrl+X", onSelect: () => api?.editCommand("cut") },
        { label: "Copier", shortcut: "Ctrl+C", onSelect: () => api?.editCommand("copy") },
        { label: "Coller", shortcut: "Ctrl+V", onSelect: () => api?.editCommand("paste") },
        { label: "Tout sélectionner", shortcut: "Ctrl+A", onSelect: () => api?.editCommand("selectAll") },
      ],
    },
    {
      id: "view",
      label: "View",
      items: [
        { label: "Recharger la page", shortcut: "Ctrl+R", onSelect: () => webviewRef.current?.reload() },
        { label: inspectEnabled ? "Désactiver Inspect" : "Activer Inspect", shortcut: "Ctrl+I", onSelect: () => toggleInspect() },
        { label: bottomOpen ? "Masquer le panneau inférieur" : "Afficher le panneau inférieur", onSelect: () => setBottomOpen((prev) => !prev) },
        { separator: true },
        { label: "Zoom arrière", shortcut: "Ctrl+-", onSelect: () => changeZoom(-10) },
        { label: "Zoom 100 %", onSelect: () => setPreviewZoom(null) },
        { label: "Zoom avant", shortcut: "Ctrl++", onSelect: () => changeZoom(10) },
        { separator: true },
        { label: "Ouvrir Clone Studio", onSelect: () => { setLeftTab("clone"); setDesignOpen(false); setCloneOpen(true); } },
        { label: "Ouvrir Design Library", onSelect: () => { setLeftTab("design"); setDesignOpen(true); } },
        { label: "Ouvrir Widget Factory", onSelect: () => { setLeftTab("widgets"); setWidgetOpen(true); } },
        { label: "Plein écran", shortcut: "F11", onSelect: () => api?.windowControl("fullscreen") },
      ],
    },
    {
      id: "window",
      label: "Window",
      items: [
        { label: "Réduire", onSelect: () => api?.windowControl("minimize") },
        { label: "Agrandir / Restaurer", onSelect: () => api?.windowControl("maximize") },
        { separator: true },
        { label: "Fermer", shortcut: "Alt+F4", onSelect: () => api?.windowControl("close") },
      ],
    },
    {
      id: "help",
      label: "Help",
      items: [
        { label: "Ouvrir Clone Studio", onSelect: () => { setLeftTab("clone"); setDesignOpen(false); setCloneOpen(true); } },
        { separator: true },
        { label: "À propos de Source Browser", onSelect: () => setAboutOpen(true) },
      ],
    },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0b1220] text-slate-200">
      <header
        className="app-titlebar flex shrink-0 items-center gap-2 border-b border-slate-800/70 bg-[#0b1220] px-2 py-1"
        onDoubleClick={(event) => {
          if ((event.target as HTMLElement).closest("button,input,select,form,nav,.no-drag")) return;
          api?.windowControl("maximize");
        }}
      >
        <div className="flex shrink-0 items-center gap-2 pr-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/20 text-sky-400">
            <MousePointer2 size={16} />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100">Source Browser</span>
        </div>

        <nav className="no-drag flex shrink-0 items-center gap-0.5" aria-label="Menu principal">
          {headerMenus.map((menu) => (
            <div key={menu.id} className="no-drag relative">
              <button
                type="button"
                onClick={() => setHeaderMenu((prev) => (prev === menu.id ? null : menu.id))}
                className={`rounded px-1.5 py-1 text-[11px] transition-colors ${
                  headerMenu === menu.id
                    ? "bg-slate-800 text-slate-100"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                {menu.label}
              </button>
              {headerMenu === menu.id && (
                <>
                  <div className="no-drag fixed inset-0 z-40" onClick={() => setHeaderMenu(null)} />
                  <div className="no-drag absolute left-0 top-full z-50 mt-1 min-w-52 overflow-hidden rounded-lg border border-slate-700 bg-[#0f172a] p-1 shadow-2xl">
                    {menu.items.map((item, index) =>
                      item.separator ? (
                        <div key={`sep-${index}`} className="my-1 h-px bg-slate-800" />
                      ) : (
                        <button
                          key={item.label ?? index}
                          type="button"
                          disabled={item.disabled}
                          onClick={item.disabled ? undefined : runMenuAction(item.onSelect ?? (() => undefined))}
                          className="flex w-full items-center justify-between gap-4 rounded px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span>{item.label}</span>
                          {item.shortcut && <span className="shrink-0 text-[9px] text-slate-500">{item.shortcut}</span>}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </nav>

        <button
          type="button"
          onClick={chooseProject}
          title={project?.projectRoot}
          className="flex max-w-44 shrink-0 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/60 hover:text-slate-100"
        >
          <FolderOpen size={14} className="shrink-0 text-sky-400" />
          <span className="truncate">{project ? basename(project.projectRoot) : "Choisir un projet"}</span>
          {project && <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">{project.framework}</span>}
        </button>


        <div className="flex items-center gap-1 pl-2">
          <button type="button" title="Retour" onClick={() => webviewRef.current?.goBack()} className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <ArrowLeft size={16} />
          </button>
          <button type="button" title="Avancer" onClick={() => webviewRef.current?.goForward()} className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <ArrowRight size={16} />
          </button>
          <button type="button" title="Recharger" onClick={() => webviewRef.current?.reload()} className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <RotateCw size={16} />
          </button>
        </div>

        <form
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 focus-within:border-sky-500/70"
          onSubmit={(event) => {
            event.preventDefault();
            navigateTo();
          }}
        >
          <Globe size={14} className="shrink-0 text-slate-500" />
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"
            placeholder="http://localhost:8000/"
            spellCheck={false}
          />
        </form>

        <select
          value={mode}
          onChange={(event) => handleModeChange(event.target.value)}
          className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500/70"
          title="Mode de travail"
        >
          {MODE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={viewportPreset}
          onChange={(event) => {
            setViewportPreset(event.target.value);
            setLandscape(false);
            setPreviewZoom(null);
          }}
          className="rounded-md border border-slate-700/80 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-300 outline-none focus:border-sky-500/70"
          title="Responsive Studio"
        >
          <option value="desktop">Desktop</option>
          <option value="tablet">Tablette 768×1024</option>
          <option value="mobile">Mobile 390×844</option>
          <option value="mobileSmall">Mobile 360×740</option>
        </select>

        <div className="flex items-center gap-0.5 rounded-md border border-slate-700/80 bg-slate-900/60 px-0.5 py-0.5" title="Contrôles du viewport">
          <button
            type="button"
            onClick={rotateViewport}
            disabled={!activePreset}
            title={landscape ? "Remettre en portrait" : "Tourner l'écran"}
            className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            onClick={() => changeZoom(-10)}
            disabled={previewZoomPercent <= 25}
            title="Zoom arrière"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom(null)}
            title="Zoom 100 % — rendu net natif"
            className="min-w-10 rounded px-1 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            {previewZoomPercent}%
          </button>
          <button
            type="button"
            onClick={() => changeZoom(10)}
            disabled={previewZoomPercent >= 200}
            title="Zoom avant"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Plus size={12} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => toggleInspect()}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
            inspectEnabled
              ? "border-orange-400/70 bg-orange-500/20 text-orange-300"
              : "border-slate-700 bg-slate-800/70 text-slate-300 hover:border-sky-500/60 hover:text-slate-100"
          }`}
          title="Activer/désactiver l'inspecteur visuel"
        >
          <Crosshair size={14} />
          Inspect
        </button>

        <div className="no-drag ml-1 flex shrink-0 items-center gap-0.5 rounded-md border border-slate-800 bg-slate-900/50 p-0.5">
          <button
            type="button"
            title="Réduire"
            aria-label="Réduire la fenêtre"
            onClick={() => api?.windowControl("minimize")}
            className="flex h-6 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            title="Agrandir / Restaurer"
            aria-label="Agrandir ou restaurer la fenêtre"
            onClick={() => api?.windowControl("maximize")}
            className="flex h-6 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Square size={10} />
          </button>
          <button
            type="button"
            title="Fermer"
            aria-label="Fermer la fenêtre"
            onClick={() => api?.windowControl("close")}
            className="flex h-6 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-600 hover:text-white"
          >
            <X size={13} />
          </button>
        </div>
      </header>

      {error && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-900/60 bg-red-950/50 px-3 py-1.5 text-xs text-red-300">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} /> {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="rounded p-0.5 hover:bg-red-900/50">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="flex shrink-0 border-r border-slate-800 bg-[#0d1526]" style={{ width: leftWidth }}>
          <nav
            className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-slate-800 bg-[#0a1120] py-2"
            aria-label="Navigation latérale"
          >
            {leftTabs.map((tab) => {
              const Icon = tab.icon;
              const active = leftTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.label}
                  aria-label={tab.label}
                  aria-pressed={active}
                  onClick={() => {
                    setLeftTab(tab.id);
                    setDesignOpen(tab.id === "design");
                    setWidgetOpen(tab.id === "widgets");
                  }}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    active
                      ? "bg-sky-500/15 text-sky-300"
                      : "text-slate-500 hover:bg-slate-800/70 hover:text-slate-200"
                  }`}
                >
                  <Icon size={16} />
                  {active && <span className="absolute -left-1.5 h-4 w-0.5 rounded-r bg-sky-400" />}
                </button>
              );
            })}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-2.5">
              <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {activeLeftTab.label}
              </span>
              {leftTab === "clone" && cloneReferencePath && (
                <span className="truncate text-[9px] text-slate-600">{basename(cloneReferencePath)}</span>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2 text-xs">
              {leftTab === "pages" && (
                <div className="space-y-1.5">
                  {tabs.map((tab) => (
                    <div
                      key={tab.id}
                      onClick={() => selectTab(tab.id)}
                      className={`group cursor-pointer rounded-md border px-2 py-1.5 ${
                        tab.id === activeTabId
                          ? "border-sky-500/50 bg-sky-500/10"
                          : "border-transparent bg-slate-800/40 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-medium text-slate-200">{tab.title || "Sans titre"}</span>
                        {tabs.length > 1 && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              closeTab(tab.id);
                            }}
                            className="rounded p-0.5 text-slate-500 opacity-0 hover:bg-slate-700 hover:text-slate-200 group-hover:opacity-100"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-500">{tab.projectRoot ? basename(tab.projectRoot) : "Projet courant"} · {tab.url}</div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => { void addTab(); }}
                    className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-slate-700 py-1.5 text-slate-400 hover:border-sky-500/60 hover:text-sky-300"
                  >
                    <Plus size={12} /> Nouvel onglet
                  </button>

                </div>
              )}

              {leftTab === "files" && (
                <div className="space-y-2">
                  {context?.probableSource?.candidates?.length ? (
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Sources probables</div>
                      <div className="space-y-1">
                        {context.probableSource.candidates.map((candidate) => (
                          <div key={candidate.file} className="rounded border border-orange-500/30 bg-orange-500/5 px-2 py-1">
                            <div className="mono truncate text-[10px] text-orange-200">{candidate.file}</div>
                            <div className="text-[10px] text-slate-500">
                              {Math.round(candidate.score * 100)}% · {candidate.reasons.slice(0, 2).join(", ")}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <input
                    value={fileFilter}
                    onChange={(event) => setFileFilter(event.target.value)}
                    placeholder="Filtrer les fichiers…"
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/60"
                  />
                  <div className="mono text-[10px] text-slate-400">
                    {filteredFiles.length ? (
                      <FileTree nodes={fileTree} expanded={expandedFolders} onToggle={toggleFolder} onOpen={openProjectFile} />
                    ) : (
                      <div className="p-2 text-slate-600">Aucun fichier</div>
                    )}
                  </div>
                </div>
              )}

              {leftTab === "history" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Sélections</span>
                    <button type="button" onClick={refreshHistory} title="Rafraîchir l'historique" className="rounded p-1 text-slate-500 hover:text-sky-300">
                      <RefreshCw size={11} />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {(historyData?.selections ?? []).map((entry) => (
                      <div key={entry.id} className="rounded border border-slate-800 bg-slate-800/30 px-2 py-1">
                        <div className="mono truncate text-[10px] text-slate-300">{entry.selector}</div>
                        <div className="text-[10px] text-slate-600">{formatTime(entry.createdAt)}</div>
                      </div>
                    ))}
                    {!historyData?.selections?.length && <div className="text-slate-600">Aucune sélection</div>}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Modifications visuelles</div>
                  <div className="space-y-1">
                    {edits.map((edit, index) => (
                      <div key={edit.id ?? index} className="mono rounded border border-slate-800 bg-slate-800/30 px-2 py-1 text-[10px] text-slate-300">
                        <div className="truncate text-slate-500">{edit.selector}</div>
                        <div>
                          {edit.property}: <span className="text-sky-300">{edit.value}</span>
                        </div>
                      </div>
                    ))}
                    {!edits.length && <div className="text-slate-600">Aucune modification</div>}
                  </div>
                </div>
              )}

              {leftTab === "design" && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-2">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
                      <LayoutGrid size={12} /> Design Library
                    </div>
                    <p className="text-[10px] leading-relaxed text-slate-400">
                      Galerie de maquettes, templates, composants et Agent Skills avec fiches normalisées, favoris, collections et comparaison.
                    </p>
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/40 p-2 text-[10px] text-slate-400">
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">1</span>
                      <span>Parcourez la section Maquettes et ouvrez les fiches.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">2</span>
                      <span>Choisissez une ou plusieurs références, puis comparez-les si besoin.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">3</span>
                      <span>« Préparer le prompt » ajoute les fiches choisies dans la demande de l'agent.</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDesignOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md bg-violet-600 px-2 py-2 text-[11px] font-medium text-white hover:bg-violet-500"
                  >
                    <LayoutGrid size={12} /> Ouvrir la galerie
                  </button>

                  <div className="rounded border border-slate-800 bg-slate-900/40 p-2 text-[10px] leading-relaxed text-slate-500">
                    Les sources connectées sont le catalogue local et les compétences locales. Les sites externes sont ouverts comme liens, sans synchronisation simulée. Aucun aperçu synthétique n'est généré : seuls les métadonnées, liens sources et extraits de code réels sont transmis.
                  </div>
                </div>
              )}

              {leftTab === "widgets" && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-2">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                      <Blocks size={12} /> Widget Factory
                    </div>
                    <p className="text-[10px] leading-relaxed text-slate-400">
                      Fabriquez des widgets à partir d'une description, modifiez-les, prévisualisez-les dans la page puis intégrez-les dans la source avec vérification et annulation.
                    </p>
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/40 p-2 text-[10px] text-slate-400">
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">1</span>
                      <span>Créez un widget par description ou depuis la bibliothèque de types.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">2</span>
                      <span>Ajustez propriétés, variantes et effets sans simuler les actions métier.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/15 text-[9px] text-sky-300">3</span>
                      <span>Sélectionnez une cible avec Inspect, prévisualisez, intégrez puis vérifiez.</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setWidgetOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-2 py-2 text-[11px] font-medium text-white hover:bg-sky-500"
                  >
                    <Blocks size={12} /> Ouvrir la fabrique
                  </button>

                  <div className="rounded border border-slate-800 bg-slate-900/40 p-2 text-[10px] leading-relaxed text-slate-500">
                    L'intégration durable automatisée s'applique aux sources HTML et templates (static, django). Chaque widget créé génère aussi son dossier dédié dans {"widgets/<nom-id>"} (widget.html, widget.css, widget.js, widget.json). React, Tailwind et Flutter exportent du code sans écriture source. Les actions sans API existante restent « À connecter ».
                  </div>
                </div>
              )}

              {leftTab === "clone" && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-2">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                      <Layers size={12} /> Clone Studio
                    </div>
                    <p className="text-[10px] leading-relaxed text-slate-500">
                      Reconstruction visuelle mesurée : référence, rendu réel, comparaison et validation.
                    </p>
                  </div>

                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Source</div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "url", label: "URL" },
                          { id: "image", label: "Image" },
                          { id: "zip", label: "ZIP" },
                          { id: "figma", label: "Figma" },
                          { id: "html", label: "HTML/CSS" },
                        ] as Array<{ id: CloneSourceType; label: string }>
                      ).map((source) => (
                        <button
                          key={source.id}
                          type="button"
                          onClick={() => setCloneSourceType(source.id)}
                          className={`rounded border px-2 py-1 text-[10px] ${
                            cloneSourceType === source.id
                              ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                              : "border-slate-800 bg-slate-800/30 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {source.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {cloneSourceType === "url" || cloneSourceType === "figma" ? (
                    <input
                      value={cloneReferenceUrl}
                      onChange={(event) => setCloneReferenceUrl(event.target.value)}
                      placeholder={cloneSourceType === "figma" ? "Lien de maquette Figma…" : "https://exemple.com/page"}
                      spellCheck={false}
                      className="mono w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-[10px] text-slate-200 outline-none focus:border-sky-500/60"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={pickCloneReference}
                      className="flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-slate-700 px-2 py-1.5 text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200"
                    >
                      <FolderOpen size={12} /> Choisir un fichier…
                    </button>
                  )}
                  {cloneReferencePath && (
                    <div className="mono truncate rounded bg-slate-950/70 px-2 py-1 text-[9px] text-slate-500" title={cloneReferencePath}>
                      {cloneReferencePath}
                    </div>
                  )}

                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Technologie cible</div>
                    <select
                      value={cloneTargetTech}
                      onChange={(event) => setCloneTargetTech(event.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-[10px] text-slate-200 outline-none focus:border-sky-500/60"
                    >
                      <option value="html-css">HTML / CSS</option>
                      <option value="react-tailwind">React + Tailwind</option>
                      <option value="vue">Vue</option>
                      <option value="svelte">Svelte</option>
                      <option value="flutter">Flutter</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCloneOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-2 py-2 text-[11px] font-medium text-white hover:bg-sky-500"
                  >
                    <Maximize2 size={12} /> Ouvrir l'espace de travail
                  </button>

                  <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Progression</div>
                    <div className="text-[10px] text-slate-400">Phase 1 / 13 · Inventaire des pages</div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded bg-slate-800">
                      <div className="h-full w-[8%] rounded bg-sky-400" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        <ResizeHandle
          label="Redimensionner le panneau latéral gauche"
          valueNow={leftWidth}
          valueMin={LEFT_SIDEBAR_MIN}
          valueMax={Math.max(LEFT_SIDEBAR_MIN, Math.min(LEFT_SIDEBAR_MAX, (typeof window !== "undefined" ? window.innerWidth : 1400) - rightWidth - 360))}
          onDelta={resizeLeftSidebar}
          onReset={() => setLeftWidth(LEFT_SIDEBAR_DEFAULT)}
        />

        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#111c33]">
            <div className="h-full w-full overflow-auto p-2">
              <div className={`flex items-center justify-center ${deviceSize ? "h-max min-h-full w-max min-w-full" : "h-full w-full"}`}>
                <div
                  className={`relative overflow-hidden ${
                    activePreset ? "shrink-0 rounded-lg border border-slate-700 shadow-2xl" : "h-full w-full"
                  }`}
                  style={
                    deviceSize
                      ? { width: deviceSize.width * previewScale, height: deviceSize.height * previewScale }
                      : { width: "100%", height: "100%" }
                  }
                >
                  <div
                    style={
                      deviceSize
                        ? {
                            position: "absolute",
                            left: 0,
                            top: 0,
                            width: deviceSize.width,
                            height: deviceSize.height,
                            ...(previewScale === 1
                              ? {}
                              : { transform: `scale(${previewScale})`, transformOrigin: "top left" }),
                          }
                        : { width: "100%", height: "100%" }
                    }
                  >
                    <Webview
                      key={activeTabId}
                      ref={webviewRef}
                      src={activeTab?.url}
                      partition="persist:source-browser"
                      className="h-full w-full"
                      style={deviceSize ? { width: deviceSize.width, height: deviceSize.height, borderRadius: 6 } : { width: "100%", height: "100%" }}
                    />
                  </div>
                </div>
              </div>
            </div>
            <PreviewTools session={activeSessionId} view={webviewRef} url={activeTab.url} edits={edits}
              error={previewError} before={before} capture={captureBefore} onFiles={() => setLeftTab('files')}
              onRetry={() => { if (missingProject && activeSessionId) void openAgentSession(activeSessionId); else webviewRef.current?.reload(); }} />
            {inspectEnabled && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-full border border-orange-400/50 bg-slate-950/90 px-3 py-1 text-[11px] text-orange-200 shadow-lg">
                Inspection active — cliquez pour ajouter ou retirer un élément (Échap = quitter)
              </div>
            )}
            {patchNotice && (
              <div className="pointer-events-none absolute bottom-2 left-3 z-10 rounded border border-emerald-500/40 bg-slate-950/90 px-2 py-1 text-[10px] text-emerald-300 shadow-lg">
                {patchNotice}
              </div>
            )}
            {activePreset && (
              <div className="pointer-events-none absolute bottom-2 right-3 rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-slate-400">
                {deviceSize?.width}×{deviceSize?.height} · {previewZoomPercent}%
              </div>
            )}
            {loading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 text-xs text-slate-300">
                <Loader2 size={16} className="mr-2 animate-spin" /> Chargement de Source Browser…
              </div>
            )}
          </div>

          {cloneOpen && (
            <CloneStudio
              sourceType={cloneSourceType}
              referenceUrl={cloneReferenceUrl}
              referencePath={cloneReferencePath}
              referenceImage={cloneReferenceImage}
              targetTech={cloneTargetTech}
              targetUrl={cloneDisplayUrl}
              refreshKey={projectRevision}
              deviceSize={deviceSize}
              viewportLabel={activePreset ? `${deviceSize?.width}×${deviceSize?.height}` : "Desktop"}
              inspectEnabled={inspectEnabled}
              onTargetReady={activateCloneTarget}
              onClose={closeCloneStudio}
            />
          )}

          {designOpen && (
            <DesignLibrary
              onClose={() => setDesignOpen(false)}
              onAddToPrompt={addDesignPrompt}
              onClone={cloneDesignResource}
            />
          )}

          {widgetOpen && (
            <WidgetFactory
              selection={selection}
              onClose={() => setWidgetOpen(false)}
            />
          )}

          {bottomOpen && (
            <>
              <ResizeHandle
                orientation="horizontal"
                label="Redimensionner le panneau inférieur"
                valueNow={bottomHeight}
                valueMin={BOTTOM_PANEL_MIN}
                valueMax={Math.max(BOTTOM_PANEL_MIN, Math.min(BOTTOM_PANEL_MAX, (typeof window !== "undefined" ? window.innerHeight : 900) - 180))}
                onDelta={resizeBottomPanel}
                onReset={() => setBottomHeight(BOTTOM_PANEL_DEFAULT)}
              />
              <section style={{ height: bottomHeight }} className="flex shrink-0 flex-col border-t border-slate-800 bg-[#0d1526]">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-2">
                <div className="flex items-center gap-0.5">
                  {bottomTabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBottomTab(tab.id)}
                        className={`flex items-center gap-1.5 border-b-2 px-2.5 py-1.5 text-[11px] ${
                          bottomTab === tab.id
                            ? "border-sky-400 text-sky-300"
                            : "border-transparent text-slate-500 hover:text-slate-300"
                        }`}
                      >
                        <Icon size={12} />
                        {tab.label}
                        {tab.count !== undefined && tab.count > 0 && (
                          <span className="rounded bg-slate-800 px-1 text-[9px] text-slate-400">{tab.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-600">
                    {project?.framework} · MCP {info?.mcpPort ?? "—"}
                  </span>
                  <button type="button" onClick={() => setBottomOpen(false)} className="rounded p-1 text-slate-500 hover:text-slate-200">
                    <ChevronDown size={14} />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-auto p-2 text-xs">
                {bottomTab === "console" && (
                  <div className="space-y-0.5">
                    <div className="mb-1 flex justify-end">
                      <button type="button" onClick={() => setConsoleEntries([])} className="text-[10px] text-slate-500 hover:text-slate-300">
                        Effacer
                      </button>
                    </div>
                    {consoleEntries.map((entry, index) => (
                      <div key={index} className="mono flex gap-2 rounded px-1 py-0.5 text-[11px] hover:bg-slate-800/30">
                        <span className="shrink-0 text-slate-600">{formatTime(entry.timestamp)}</span>
                        <span className={`shrink-0 uppercase ${entry.level === "error" ? "text-red-400" : entry.level === "warning" ? "text-amber-400" : "text-slate-500"}`}>
                          {entry.level}
                        </span>
                        <span className="whitespace-pre-wrap break-all text-slate-300">{entry.message}</span>
                      </div>
                    ))}
                    {!consoleEntries.length && <div className="p-2 text-slate-600">Aucun message console. Naviguez dans la page.</div>}
                  </div>
                )}

                {bottomTab === "network" && (
                  <div className="space-y-1">
                    {networkEntries.map((entry, index) => (
                      <div key={index} className="mono flex items-center gap-2 rounded border border-slate-800 bg-slate-800/30 px-2 py-1 text-[10px]">
                        <span className="text-slate-600">{formatTime(entry.ts)}</span>
                        <span className="truncate text-slate-300">{entry.url}</span>
                        {entry.title && <span className="ml-auto shrink-0 text-slate-500">{entry.title}</span>}
                      </div>
                    ))}
                    {!networkEntries.length && <div className="p-2 text-slate-600">Aucune navigation enregistrée.</div>}
                  </div>
                )}

                {bottomTab === "dom" && (
                  <div>
                    {context ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="mb-1 text-[10px] font-semibold uppercase text-slate-500">HTML</div>
                          <pre className="mono max-h-40 overflow-auto whitespace-pre-wrap break-all rounded border border-slate-800 bg-slate-950/70 p-2 text-[10px] text-slate-300">
                            {context.html}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 text-[10px] font-semibold uppercase text-slate-500">CSS clés</div>
                          <div className="mono max-h-40 overflow-auto rounded border border-slate-800 bg-slate-950/70 p-2 text-[10px]">
                            {Object.entries(context.keyStyles ?? {}).map(([prop, value]) => (
                              <div key={prop} className="flex gap-2">
                                <span className="text-sky-400">{prop}:</span>
                                <span className="text-slate-300">{value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2 text-slate-600">Sélectionnez un élément pour voir son HTML et ses styles.</div>
                    )}
                  </div>
                )}

                {bottomTab === "git" && (
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={refreshGit}
                        disabled={gitLoading}
                        className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:border-sky-500/60"
                      >
                        {gitLoading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Rafraîchir
                      </button>
                      <span className="text-[10px] text-slate-500">{project?.projectRoot}</span>
                    </div>
                    {gitResult?.error && <div className="text-[11px] text-red-400">{gitResult.error}</div>}
                    {gitResult && !gitResult.error && (
                      <pre className="mono max-h-36 overflow-auto whitespace-pre-wrap rounded border border-slate-800 bg-slate-950/70 p-2 text-[10px] text-slate-300">
                        <span className="text-sky-400"># status</span>
                        {"\n"}
                        {gitResult.status || "(propre)"}
                        {"\n\n"}
                        <span className="text-sky-400"># diff</span>
                        {"\n"}
                        {gitResult.diff || "(aucun changement)"}
                      </pre>
                    )}
                    {!gitResult && !gitLoading && <div className="text-slate-600">Cliquez sur Rafraîchir pour inspecter le diff Git du projet.</div>}
                  </div>
                )}

                {bottomTab === "tests" && (
                  <div className="flex h-full flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={testCommand}
                        onChange={(event) => setTestCommand(event.target.value)}
                        className="mono min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-500/60"
                        placeholder="npm test"
                      />
                      <button
                        type="button"
                        onClick={runTests}
                        disabled={testsRunning}
                        className="flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {testsRunning ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Exécuter
                      </button>
                      {testsStatus && <span className="text-[10px] text-slate-400">{testsStatus}</span>}
                    </div>
                    <pre className="mono min-h-0 flex-1 overflow-auto whitespace-pre-wrap rounded border border-slate-800 bg-slate-950/70 p-2 text-[10px] text-slate-300">
                      {testsOutput || "La sortie des tests apparaîtra ici."}
                    </pre>
                  </div>
                )}

                {bottomTab === "skills" && (
                  <div className="flex h-full gap-3">
                    <div className="w-72 shrink-0 overflow-y-auto pr-1">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                        <span>
                          {skills.length} compétences · <span className="text-sky-300">{manualSkillIds.length} incluse(s) pour l'agent</span>
                        </span>
                        {manualSkillIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setManualSkillIds([])}
                            className="shrink-0 text-[10px] text-slate-400 hover:text-slate-200"
                          >
                            Tout retirer
                          </button>
                        )}
                      </div>
                      <div className="mb-1 text-[10px] text-slate-600"><span className="mono">{skillsDir || ".agents/skills"}</span></div>
                      <div className="space-y-1">
                        {skills.map((skill) => {
                          const manualSelected = manualSkillIds.includes(skill.id);
                          const suggested = suggestedSkillIds.has(skill.id);
                          const opened = skillContent?.id === skill.id;
                          return (
                            <button
                              key={skill.id}
                              type="button"
                              onClick={() => toggleManualSkill(skill.id)}
                              title={manualSelected ? "Cliquer pour retirer de l'agent" : "Cliquer pour inclure dans l'envoi à l'agent"}
                              className={`block w-full rounded border px-2 py-1 text-left ${
                                manualSelected
                                  ? "border-sky-500/70 bg-sky-500/15"
                                  : suggested
                                    ? "border-orange-500/40 bg-orange-500/5 hover:border-orange-400/60"
                                    : "border-slate-800 bg-slate-800/30 hover:border-slate-700"
                              } ${opened ? "ring-1 ring-sky-400/40" : ""}`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="mono flex items-center gap-1 text-[10px] text-slate-200">
                                  {manualSelected && <CheckCircle2 size={11} className="shrink-0 text-sky-400" />}
                                  {skill.id}
                                </span>
                                <span className="rounded bg-slate-800 px-1 text-[9px] text-slate-400">{skill.category}</span>
                              </div>
                              <div className="mt-0.5 line-clamp-2 text-[10px] text-slate-500">{skill.description}</div>
                              {manualSelected && <div className="mt-0.5 text-[9px] font-semibold text-sky-300">Envoyée à l'agent</div>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 overflow-auto rounded border border-slate-800 bg-slate-950/70 p-2">
                      {skillContent ? (
                        <pre className="mono whitespace-pre-wrap text-[10px] text-slate-300">{skillContent.content}</pre>
                      ) : (
                        <div className="text-[11px] text-slate-600">
                          Cliquez sur une compétence pour l'inclure dans l'envoi à l'agent et afficher son SKILL.md. Les compétences orange sont suggérées automatiquement.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              </section>
            </>
          )}

          {!bottomOpen && (
            <button
              type="button"
              onClick={() => setBottomOpen(true)}
              className="flex shrink-0 items-center justify-center gap-1 border-t border-slate-800 bg-[#0d1526] py-1 text-[10px] text-slate-500 hover:text-slate-300"
            >
              <ChevronUp size={12} /> Afficher le panneau inférieur
            </button>
          )}
        </main>

        <ResizeHandle
          label="Redimensionner le panneau Agent IA"
          valueNow={rightWidth}
          valueMin={RIGHT_SIDEBAR_MIN}
          valueMax={Math.max(RIGHT_SIDEBAR_MIN, Math.min(RIGHT_SIDEBAR_MAX, (typeof window !== "undefined" ? window.innerWidth : 1400) - leftWidth - 360))}
          onDelta={resizeRightSidebar}
          onReset={() => setRightWidth(RIGHT_SIDEBAR_DEFAULT)}
        />

        <aside className="flex shrink-0 flex-col border-l border-slate-800 bg-[#0d1526]" style={{ width: rightWidth }}>
          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Bot size={14} className="text-sky-400" /> Agent IA
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">MCP {info?.mcpPort ?? "—"}</span>
              <button
                type="button"
                onClick={newAgentConversation}
                disabled={isRunningAgent}
                title="Nouvelle conversation"
                className="flex items-center gap-0.5 rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-400 hover:border-sky-500/50 hover:text-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={10} /> Nouvelle
              </button>
            </div>
          </div>

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-3 text-xs">
            <section className="mb-4 rounded-lg border border-slate-800 bg-slate-900/40 p-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <MousePointer2 size={12} />
                  {selectedElements.length > 1 ? `Éléments sélectionnés (${selectedElements.length})` : "Élément sélectionné"}
                </div>
                {selection && (
                  <button
                    type="button"
                    onClick={() => api?.clearSelection()}
                    title="Tout désélectionner"
                    className="flex items-center gap-0.5 text-[9px] text-slate-500 hover:text-slate-300"
                  >
                    <X size={10} /> Effacer
                  </button>
                )}
              </div>
              {context ? (
                <div className="space-y-1.5">
                  <div
                    className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden"
                    aria-label={selectedElements.length > 1 ? `${selectedElements.length} éléments sélectionnés` : "Élément sélectionné"}
                  >
                    {selectedElements.map((element, index) => {
                      const isPrimary = element.selector === context.selector;
                      const label = selectionChipLabel(element);
                      return (
                        <span
                          key={`${element.selector}-${index}`}
                          aria-label={isPrimary ? `${label} (principal)` : label}
                          title={selectionChipTitle(element)}
                          className={`inline-flex min-w-0 items-center gap-1 rounded-[3px] border px-1.5 py-0.5 text-[10px] ${
                            selectedElements.length > 1 ? "flex-1" : "max-w-full"
                          } ${
                            isPrimary
                              ? "border-orange-500/40 bg-orange-500/10 text-orange-100"
                              : "border-slate-700 bg-slate-950/60 text-slate-300"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-2 w-3 shrink-0 rounded-[2px] ${isPrimary ? "bg-orange-400" : "bg-slate-500"}`}
                          />
                          <span className="mono truncate">{label}</span>
                        </span>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Cliquez dans la page pour ajouter ou retirer un élément.
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-slate-600">
                  Activez <span className="text-orange-300">Inspect</span> puis cliquez un ou plusieurs éléments dans la page. Cliquez à nouveau un élément pour le retirer.
                </div>
              )}
            </section>

            {context && (
              <section className="mb-4 rounded-lg border border-slate-800 bg-slate-900/40 p-2">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Palette size={12} /> Position & apparence
                  </span>
                  <button type="button" onClick={() => api?.reloadPage()} className="text-[10px] normal-case text-slate-500 hover:text-slate-300">
                    Recharger
                  </button>
                </div>
                <div className="mb-2 grid grid-cols-2 gap-1 text-[10px] text-slate-400">
                  <div>
                    <span className="text-slate-600">Position</span> {Math.round(context.dimensions?.x ?? 0)}, {Math.round(context.dimensions?.y ?? 0)}
                  </div>
                  <div>
                    <span className="text-slate-600">Taille</span> {Math.round(context.dimensions?.width ?? 0)}×{Math.round(context.dimensions?.height ?? 0)}
                  </div>
                  <div className="mono col-span-2 truncate text-[9px] text-slate-500" title={context.selector}>
                    {context.selector}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {STYLE_GROUPS.map((group, groupIndex) => (
                    <details
                      key={group.title}
                      open={groupIndex === 0}
                      className="rounded border border-slate-800 bg-slate-950/40 p-1.5"
                    >
                      <summary className="cursor-pointer select-none text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {group.title}
                      </summary>
                      <div className="mt-1.5 space-y-1">
                        {group.fields.map((field) => (
                          <StyleField
                            key={`${context.selector}-${field.prop}`}
                            field={field}
                            initialValue={
                              context.keyStyles?.[field.prop] ??
                              context.computedCss?.[field.prop] ??
                              ""
                            }
                            onApply={(value) => applyStyle(field.prop, value)}
                          />
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
                {selectionEdits.length > 0 && (
                  <div className="mt-2 rounded border border-sky-500/30 bg-sky-500/5 p-1.5">
                    <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold text-sky-300">
                      <span>Modifications enregistrées ({selectionEdits.length})</span>
                      <span className="text-[9px] font-normal text-slate-500">aperçu live</span>
                    </div>
                    <div className="space-y-0.5">
                      {selectionEdits.slice(0, 6).map((edit, index) => (
                        <div key={edit.id ?? index} className="mono flex gap-1 text-[9px] text-slate-300">
                          <span className="shrink-0 text-slate-500">{edit.property}:</span>
                          <span className="truncate text-sky-200" title={edit.value}>{edit.value}</span>
                        </div>
                      ))}
                      {selectionEdits.length > 6 && (
                        <div className="text-[9px] text-slate-500">+{selectionEdits.length - 6} autre(s)</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={sendEditsToAgent}
                      disabled={isRunningAgent}
                      title="Envoyer ces modifications à l'agent pour les implémenter dans le code source et les conserver"
                      className="mt-1.5 flex w-full items-center justify-center gap-1 rounded bg-sky-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isRunningAgent ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                      Sauvegarder dans le code avec l'agent
                    </button>
                  </div>
                )}
              </section>
            )}

            {skillResult?.selected?.length ? (
              <section className="mb-4 rounded-lg border border-slate-800 bg-slate-900/40 p-2">
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <Sparkles size={12} className="text-orange-300" /> Compétences suggérées
                </div>
                <div className="flex flex-wrap gap-1">
                  {skillResult.selected.map((entry) => (
                    <button
                      key={entry.skill}
                      type="button"
                      onClick={() => {
                        setBottomOpen(true);
                        setBottomTab("skills");
                        openSkill(entry.skill);
                      }}
                      title={entry.reasons.join("; ")}
                      className="rounded-full border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[10px] text-orange-200 hover:bg-orange-500/20"
                    >
                      {entry.skill} <span className="text-orange-400/70">{entry.score.toFixed(1)}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-[10px] text-slate-500">{skillResult.nextAction}</div>
              </section>
            ) : null}

            {!isRunningAgent && !agentOutput && traceEvents.length === 0 && sessionMessages.length === 0 ? (
              <section className="mb-2">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <History size={12} /> Sessions existantes
                  </div>
                  <span className="text-[9px] text-slate-600">{sortedAgentSessions.length} conversation(s)</span>
                </div>
                {agentSessions.length ? (
                  <div className="space-y-1.5">
                    {sortedAgentSessions.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => openAgentSession(session.id)}
                        title={session.lastInstruction || session.title}
                        className={`w-full rounded-lg border p-2 text-left transition-colors ${
                          activeSessionId === session.id
                            ? "border-sky-500/50 bg-sky-500/10"
                            : "border-slate-800 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-medium text-slate-200">{session.title || "Conversation"}</span>
                          <span className="shrink-0 text-[9px] text-slate-500">{formatSessionDate(session.lastMessageAt ?? session.updatedAt)}</span>
                        </div>
                        <div className="mt-1 line-clamp-2 text-[10px] text-slate-400">
                          {session.lastInstruction || "Aucune instruction"}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[9px] text-slate-500">
                          <span>{AGENT_LABELS[session.lastAgent] ?? session.lastAgent}</span>
                          <span>
                            {session.messageCount} échange{session.messageCount > 1 ? "s" : ""} · {session.lastStatus}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-800 p-3 text-[11px] text-slate-500">
                    Aucune conversation enregistrée. Saisissez une instruction pour commencer.
                  </div>
                )}
              </section>
            ) : (
              <div ref={agentTranscriptRef} className="agent-chat min-w-0 space-y-4 overflow-x-hidden pr-1">
                {sessionMessages.length > 0 && (
                  <div className="space-y-4">
                    {sessionMessages.map((message) => (
                      <div key={message.id} className="space-y-1.5 border-b border-slate-800/80 pb-3">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                          <span className="font-semibold text-slate-400">Vous</span>
                          <span>{formatSessionDate(message.createdAt)}</span>
                        </div>
                        <div className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-slate-100">{message.instruction}</div>
                        {message.response && (
                          <div className="mt-2 space-y-1 border-t border-slate-800/60 pt-2">
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span className="font-semibold text-emerald-400">{AGENT_LABELS[message.agent] ?? message.agent}</span>
                              <span className="rounded bg-slate-800/80 px-1 py-0.5 text-[9px] text-slate-400">{message.status}</span>
                            </div>
                            <MarkdownContent text={message.response} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {(agentOutput || traceEvents.length > 0 || isRunningAgent) && (
                  <AgentTranscript
                    events={traceEvents}
                    output={agentOutput}
                    running={isRunningAgent}
                    agentLabel={AGENT_LABELS[agentMeta?.agent ?? agent] ?? agentMeta?.agent ?? agent}
                    showLog={showAgentLog}
                    onToggleLog={() => setShowAgentLog((prev) => !prev)}
                  />
                )}
              </div>
            )}

          </div>

          <div className="relative shrink-0 border-t border-slate-800 bg-[#0d1526] p-2.5 pt-2 text-xs">
            <div className="relative rounded-xl border border-sky-500/45 bg-[#111827] p-2 shadow-lg transition-colors focus-within:border-sky-400/80">
              {composerMenu === "model" && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setComposerMenu(null)} />
                  <div className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-[min(24rem,65vh)] overflow-y-auto rounded-xl border border-slate-700 bg-[#0f172a] p-1.5 shadow-2xl">
                    <div className="flex items-center justify-between gap-2 px-2 py-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                        Modèle · {AGENT_LABELS[agent] ?? agent}
                      </span>
                      <span className="text-[9px] text-slate-500">
                        {agentModelsLoading ? "Recherche…" : `${agentModels.length} modèle(s)`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        chooseModel("");
                        setComposerMenu(null);
                        setHoveredModel(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11px] ${
                        !model ? "bg-sky-500/20 text-sky-100" : "text-slate-100 hover:bg-slate-800"
                      }`}
                    >
                      Modèle par défaut
                    </button>
                    {model && !agentModels.includes(model) && (
                      <button
                        type="button"
                        onClick={() => {
                          chooseModel(model);
                          setComposerMenu(null);
                          setHoveredModel(null);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11px] text-slate-100 hover:bg-slate-800"
                      >
                        <span className="truncate">{shortModel(model)}</span>
                        <span className="shrink-0 text-[9px] text-slate-400">actuel</span>
                      </button>
                    )}
                    {agentModelsLoading && (
                      <div className="flex items-center gap-2 px-2 py-2 text-[10px] text-slate-400">
                        <Loader2 size={11} className="animate-spin text-sky-400" /> Chargement des modèles…
                      </div>
                    )}
                    {!agentModelsLoading && agentModelsError && (
                      <div className="px-2 py-2 text-[10px] text-amber-300">
                        Impossible de charger les modèles : {agentModelsError}
                      </div>
                    )}
                    {!agentModelsLoading && !agentModelsError && !agentModels.length && (
                      <div className="px-2 py-2 text-[10px] text-slate-400">
                        Aucun modèle détecté pour {AGENT_LABELS[agent] ?? agent}.
                      </div>
                    )}
                    {agentModels.map((item) => {
                      const info = agentModelDetails[item];
                      const providerLabel = info?.provider || (item.includes("/") ? item.split("/")[0] : "");
                      return (
                        <div
                          key={item}
                          onMouseEnter={() => setHoveredModel(item)}
                          onMouseLeave={() => setHoveredModel((current) => (current === item ? null : current))}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              chooseModel(item);
                              setComposerMenu(null);
                              setHoveredModel(null);
                            }}
                            onFocus={() => setHoveredModel(item)}
                            onBlur={() => setHoveredModel((current) => (current === item ? null : current))}
                            title={item}
                            className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11px] ${
                              model === item ? "bg-sky-500/20 text-sky-100" : "text-slate-100 hover:bg-slate-800"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate">{shortModel(item)}</span>
                              {providerLabel ? (
                                <span className="shrink-0 rounded bg-slate-800 px-1 text-[8px] uppercase text-slate-400">
                                  {providerLabel}
                                </span>
                              ) : null}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {info?.contextWindow && info.contextWindow > 0 ? (
                                <span className="rounded bg-sky-500/10 px-1 text-[8px] text-sky-300">
                                  {formatTokenCount(info.contextWindow)}
                                </span>
                              ) : null}
                              {model === item ? <CheckCircle2 size={11} className="text-sky-400" /> : null}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {hoveredModel ? (
                    <ModelInfoPopover
                      model={hoveredModel}
                      info={hoveredModelInfo}
                      agentLabel={AGENT_LABELS[agent] ?? agent}
                    />
                  ) : null}
                </>
              )}
              {queuedMessages.length > 0 && (
                <div className="mb-2 rounded-lg border border-sky-500/30 bg-sky-500/5 p-1.5">
                  <div className="flex items-center justify-between gap-2 text-[9px] font-semibold uppercase tracking-wide text-sky-300">
                    <span>
                      {queuedMessages.length} message{queuedMessages.length > 1 ? "s" : ""} en attente
                    </span>
                    <button
                      type="button"
                      onClick={clearQueuedInstructions}
                      className="normal-case text-slate-400 hover:text-slate-200"
                    >
                      Vider
                    </button>
                  </div>
                  <div className="mt-1 space-y-1">
                    {queuedMessages.map((item, index) => (
                      <div key={`${index}-${item.instruction.slice(0, 24)}`} className="flex items-start gap-1.5 text-[10px] text-slate-300">
                        <span className="mono shrink-0 text-sky-400">#{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate" title={item.instruction}>
                          {item.instruction}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeQueuedInstruction(index)}
                          title="Retirer ce message de la file"
                          className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-700 hover:text-slate-100"
                        >
                          <X size={9} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {contextFiles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {contextFiles.map((file) => (
                    <span
                      key={file}
                      className="flex max-w-full items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 text-[9px] text-slate-200"
                    >
                      <FileCode2 size={10} className="shrink-0 text-sky-400" />
                      <span className="mono max-w-44 truncate" title={file}>{basename(file)}</span>
                      <button
                        type="button"
                        onClick={() => toggleContextFile(file)}
                        title={`Retirer ${file} du contexte`}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                      >
                        <X size={9} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <textarea
                ref={instructionInputRef}
                value={instruction}
                onChange={(event) => setInstruction(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void sendToAgent();
                  }
                }}
                rows={2}
                placeholder="Décrivez votre modification, design ou fonctionnalité…"
                className="w-full resize-none border-0 bg-transparent px-1 pt-1 text-[13px] leading-relaxed text-slate-100 outline-none placeholder:text-slate-500"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={pickContextFiles}
                    title="Ajouter un fichier au contexte (n'importe quel type : zip, py, pdf…)"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  >
                    <Plus size={14} />
                  </button>
                  <div className="relative min-w-0">
                    <button
                      type="button"
                      onClick={() => setComposerMenu((prev) => (prev === "agent" ? null : "agent"))}
                      title="Changer d'agent"
                      className="flex max-w-[130px] items-center gap-1 rounded px-1.5 py-1 text-[10px] text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    >
                      <Bot size={12} className="shrink-0" />
                      <span className="truncate">{AGENT_LABELS[agent] ?? agent}</span>
                      <ChevronDown size={10} className="shrink-0" />
                    </button>
                    {composerMenu === "agent" && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setComposerMenu(null)} />
                        <div className="absolute bottom-full left-0 z-50 mb-1 min-w-52 overflow-hidden rounded-lg border border-slate-700 bg-[#0f172a] p-1 shadow-2xl">
                          <div className="px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">Agent</div>
                          {agents.map((entry) => (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => {
                                setAgent(entry.id);
                                api?.agentSetDefault(entry.id).catch(() => undefined);
                                setComposerMenu(null);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11px] ${
                                agent === entry.id
                                  ? "bg-sky-500/20 text-sky-100"
                                  : "text-slate-100 hover:bg-slate-800"
                              }`}
                            >
                              <span>{AGENT_LABELS[entry.id] ?? entry.id}</span>
                              <span className={`text-[9px] ${entry.available ? "text-emerald-400" : "text-amber-400"}`}>
                                {entry.available ? "prêt" : "non installé"}
                              </span>
                            </button>
                          ))}
                          {!agents.length && (
                            <div className="px-2 py-1.5 text-[11px] text-slate-200">Générique (prompt)</div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="relative min-w-0">
                    <button
                      type="button"
                      disabled={!agentModels.length && !agentModelsLoading}
                      onClick={() => {
                        setHoveredModel(null);
                        setComposerMenu((prev) => (prev === "model" ? null : "model"));
                      }}
                      title={model ? `Modèle : ${model} — survolez la liste pour les détails` : "Choisir le modèle LLM"}
                      className={`flex min-w-0 max-w-[180px] items-center gap-1 rounded px-1.5 py-1 text-[10px] ${
                        agentModels.length || agentModelsLoading
                          ? "text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                          : "cursor-not-allowed text-slate-500 opacity-60"
                      }`}
                    >
                      <span className="truncate">{agentModelsLoading ? "Chargement…" : model ? shortModel(model) : "Modèle"}</span>
                      <ChevronDown size={10} className="shrink-0" />
                    </button>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {isRunningAgent && (
                    <button
                      type="button"
                      onClick={() => void sendToAgent()}
                      disabled={agentStopping}
                      title="Ajouter le message à la file d'attente"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-600 text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Plus size={14} />
                    </button>
                  )}
                  {isRunningAgent ? (
                    <button
                      type="button"
                      onClick={stopAgent}
                      disabled={agentStopping}
                      title="Arrêter l'agent"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {agentStopping ? <Loader2 size={13} className="animate-spin" /> : <Square size={9} fill="currentColor" />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void sendToAgent()}
                      disabled={agentStopping}
                      title="Envoyer à l'agent"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-600 text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ArrowUp size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[9px] text-slate-600">
              <span>
                {isRunningAgent
                  ? "Entrée pour ajouter à la file d'attente · Maj+Entrée pour une nouvelle ligne"
                  : "Entrée pour envoyer · Maj+Entrée pour une nouvelle ligne"}
              </span>
              {isRunningAgent && (
                <span className="flex items-center gap-1 text-red-400">
                  {agentStopping ? "Arrêt en cours…" : "■ pour arrêter"}
                </span>
              )}
            </div>
            {agent === "generic" && (
              <div className="mt-1.5 px-1 text-[10px] text-slate-500">
                Le mode Générique affiche uniquement le prompt construit. Choisissez un agent CLI détecté (SA_agent, OpenCode, Claude Code, Codex, Gemini…) pour qu'il agisse réellement.
              </div>
            )}
          </div>
        </aside>
      </div>
      {newProjectOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 p-4" onClick={() => !newProjectCreating && setNewProjectOpen(false)}>
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0f172a] p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100"><FolderOpen size={15} className="text-sky-400" /> Nouveau projet</div>
              <button type="button" onClick={() => setNewProjectOpen(false)} disabled={newProjectCreating} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"><X size={14} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Nom du projet</span>
                <input
                  autoFocus
                  value={newProjectName}
                  onChange={(event) => setNewProjectName(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter" && !newProjectCreating) void createNewProject(); }}
                  placeholder="ex. nova-market"
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100 outline-none focus:border-sky-500"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Architecture</span>
                <select
                  value={newProjectTemplate}
                  onChange={(event) => setNewProjectTemplate(event.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100 outline-none focus:border-sky-500"
                >
                  <option value="html-css">HTML / CSS / JS</option>
                  <option value="react-tailwind">React + Tailwind + Vite</option>
                  <option value="vue">Vue + Vite</option>
                  <option value="svelte">Svelte + Vite</option>
                  <option value="flutter">Flutter</option>
                </select>
              </label>
              <div className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[10px] text-slate-500">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-400">Dossier de travail</span>
                  <button type="button" onClick={() => { void chooseProjectWorkspace(); }} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200">Choisir…</button>
                </div>
                <div className="mono mt-1 break-all">{newProjectRoot ? `${newProjectRoot}/${newProjectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "nom-projet"}` : "Dossier Projets de Source Browser"}</div>
                <div className="mt-1">Sélectionnez un dossier parent ou créez-le dans le sélecteur. Un nouveau projet, une architecture et une conversation dédiés seront créés.</div>
              </div>
              {error && <div className="rounded border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-[10px] text-red-300">{error}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setNewProjectOpen(false)} disabled={newProjectCreating} className="rounded border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-50">Annuler</button>
                <button type="button" onClick={() => { void createNewProject(); }} disabled={newProjectCreating || !newProjectName.trim()} className="flex items-center gap-1 rounded bg-sky-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50">
                  {newProjectCreating ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Créer le projet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {aboutOpen && <AboutModal info={info} onClose={() => setAboutOpen(false)} />}
    </div>
  );
}

function AboutModal({ info, onClose }: { info: AppInfo | null; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="À propos de Source Browser"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0f172a] p-4 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-500/20 text-sky-400">
              <MousePointer2 size={17} />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-100">Source Browser</div>
              <div className="text-[10px] text-slate-500">Inspecteur visuel, agent IA et Clone Studio</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X size={14} />
          </button>
        </div>
        <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-[11px] text-slate-300">
          <div>
            Projet : <span className="mono text-slate-400">{info?.projectRoot || "—"}</span>
          </div>
          <div>
            Plateforme : <span className="text-slate-400">{info?.platform || "—"}</span>
          </div>
          <div>
            Electron {info?.versions?.electron ?? "—"} · Chromium {info?.versions?.chrome ?? "—"} · Node{" "}
            {info?.versions?.node ?? "—"}
          </div>
          <div>
            Serveur MCP : <span className="text-slate-400">{info?.mcpPort ?? "—"}</span>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-sky-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

function formatCssNumber(value: number) {
  return String(Math.round(value * 10000) / 10000);
}

function clampCssNumber(value: number, min?: number, max?: number) {
  if (typeof min === "number" && value < min) return min;
  if (typeof max === "number" && value > max) return max;
  return value;
}

function nudgeStyleValue(current: string, direction: -1 | 1, field: StyleFieldDef) {
  const raw = current.trim();
  const delta = direction * (field.step ?? 1);
  const defaultUnit = field.control === "length" ? field.unit ?? "px" : "";
  const match = raw.match(/(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)/i);
  if (match && match.index !== undefined) {
    const nextNumber = clampCssNumber(Number(match[1]) + delta, field.min, field.max);
    const unit = match[2] || defaultUnit;
    const replacement = `${formatCssNumber(nextNumber)}${unit}`;
    return raw.slice(0, match.index) + replacement + raw.slice(match.index + match[0].length);
  }
  const nextNumber = clampCssNumber(delta, field.min, field.max);
  return `${formatCssNumber(nextNumber)}${defaultUnit}`;
}

function StyleField({
  field,
  initialValue = "",
  onApply,
}: {
  field: StyleFieldDef;
  initialValue?: string;
  onApply: (value: string) => void;
}) {
  const { label, prop, placeholder = "" } = field;
  const control = field.control ?? "text";
  const [value, setValue] = useState(initialValue);
  const lastCommittedRef = useRef(initialValue.trim());
  useEffect(() => {
    setValue(initialValue);
    lastCommittedRef.current = initialValue.trim();
  }, [initialValue]);

  const apply = (rawValue: string) => {
    const next = rawValue.trim();
    if (!next || next === lastCommittedRef.current) return;
    lastCommittedRef.current = next;
    setValue(next);
    onApply(next);
  };

  const commit = () => apply(value);

  const nudge = (direction: -1 | 1) => {
    const next = nudgeStyleValue(value, direction, field);
    lastCommittedRef.current = "";
    apply(next);
  };

  const labelElement = (
    <span className="w-24 shrink-0 truncate text-[9px] text-slate-500" title={label}>
      {label}
    </span>
  );

  if (control === "select") {
    const options = field.options ?? [];
    const optionValues = value && !options.includes(value) ? [value, ...options] : options;
    return (
      <div className="flex items-center gap-1.5">
        {labelElement}
        <select
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            apply(event.target.value);
          }}
          aria-label={label}
          className="mono min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-100 outline-none focus:border-sky-500/60"
        >
          <option value="">Choisir…</option>
          {optionValues.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const datalistId = field.suggestions?.length ? `style-suggestions-${prop}` : undefined;
  const datalist = datalistId ? (
    <datalist id={datalistId}>
      {field.suggestions?.map((suggestion) => (
        <option key={suggestion} value={suggestion} />
      ))}
    </datalist>
  ) : null;

  if (control === "number" || control === "length") {
    return (
      <div className="flex items-center gap-1.5">
        {labelElement}
        <div className="mono flex min-w-0 flex-1 items-center rounded border border-slate-700 bg-slate-900 focus-within:border-sky-500/60">
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => nudge(-1)}
            title={`Diminuer ${label}`}
            aria-label={`Diminuer ${label}`}
            className="flex h-[26px] w-6 shrink-0 items-center justify-center border-r border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
          >
            <Minus size={10} />
          </button>
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                nudge(1);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                nudge(-1);
              }
            }}
            inputMode="decimal"
            list={datalistId}
            placeholder={placeholder}
            aria-label={label}
            className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-center text-[10px] text-slate-100 outline-none placeholder:text-slate-600"
          />
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => nudge(1)}
            title={`Augmenter ${label}`}
            aria-label={`Augmenter ${label}`}
            className="flex h-[26px] w-6 shrink-0 items-center justify-center border-l border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
          >
            <Plus size={10} />
          </button>
        </div>
        {datalist}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {labelElement}
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
        }}
        list={datalistId}
        placeholder={placeholder}
        aria-label={label}
        className="mono min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-100 outline-none placeholder:text-slate-600 focus:border-sky-500/60"
      />
      {datalist}
      <button
        type="button"
        onClick={commit}
        title={`Appliquer ${label}`}
        className="rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-[9px] text-slate-300 hover:border-sky-500/60 hover:text-sky-300"
      >
        OK
      </button>
    </div>
  );
}

const TOOL_NAMES: Record<string, string> = {
  bash: "Bash",
  read: "Read",
  write: "Write",
  edit: "Edit",
  patch: "Patch",
  glob: "Glob",
  grep: "Grep",
  webfetch: "WebFetch",
  websearch: "WebSearch",
  todowrite: "Todo",
  todo: "Todo",
  task: "Task",
  question: "Question",
};

function toolDisplayName(tool?: string) {
  if (!tool) return "Outil";
  return TOOL_NAMES[tool.toLowerCase()] ?? `${tool.charAt(0).toUpperCase()}${tool.slice(1)}`;
}

function summarizeTool(event: AgentTraceEvent) {
  const input =
    event.input && typeof event.input === "object" ? (event.input as Record<string, unknown>) : {};
  const pick = (key: string) => {
    const value = input[key];
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  };
  const summary =
    pick("command") ||
    pick("filePath") ||
    pick("path") ||
    pick("pattern") ||
    pick("query") ||
    pick("url") ||
    pick("description") ||
    pick("prompt");
  const fallback = summary || (event.detail ?? "").trim().replace(/\s+/g, " ");
  return fallback.length > 150 ? `${fallback.slice(0, 147)}…` : fallback;
}

function AgentTranscriptItem({ event }: { event: AgentTraceEvent }) {
  const status = event.status ?? "info";

  if (event.kind === "assistant") {
    const text = (event.text ?? event.detail ?? "").trimEnd();
    if (!text) return null;
    return (
      <div className="flex items-start gap-2">
        <span className="mt-[2px] shrink-0 text-emerald-400">●</span>
        <div className="min-w-0 flex-1 whitespace-pre-wrap break-words text-slate-100">{text}</div>
      </div>
    );
  }

  if (event.kind === "tool") {
    const summary = summarizeTool(event);
    const output = (event.output ?? "").trimEnd();
    const markClass =
      status === "error"
        ? "text-red-400"
        : status === "running"
          ? "animate-pulse text-sky-400"
          : "text-sky-400";
    return (
      <div className="flex items-start gap-2">
        <span className={`mt-[2px] shrink-0 ${markClass}`}>●</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-semibold text-slate-200">{toolDisplayName(event.tool)}</span>
            {summary ? <span className="min-w-0 break-all text-slate-400">{summary}</span> : null}
            {status === "error" ? <span className="text-red-400">échec</span> : null}
          </div>
          {output ? (
            <pre className="mono mt-1 max-h-40 w-full max-w-full overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] border-l-2 border-slate-800 pl-2 text-[10px] leading-relaxed text-slate-500">
              {output}
            </pre>
          ) : null}
        </div>
      </div>
    );
  }

  if (event.kind === "task") {
    const items = event.items ?? [];
    const summary = summarizeTool(event);
    return (
      <div className="flex items-start gap-2">
        <span className="mt-[2px] shrink-0 text-orange-300">●</span>
        <div className="min-w-0 flex-1">
          <div className="text-slate-300">Plan</div>
          {items.length ? (
            <div className="mt-1 space-y-0.5">
              {items.map((item, index) => {
                const done = item.status === "completed";
                const inProgress = item.status === "in_progress" || item.status === "running";
                return (
                  <div key={index} className="flex items-start gap-1.5 text-[10px]">
                    <span
                      className={`shrink-0 ${
                        done ? "text-emerald-400" : inProgress ? "text-sky-400" : "text-slate-600"
                      }`}
                    >
                      {done ? "✓" : inProgress ? "◐" : "○"}
                    </span>
                    <span className={done ? "text-slate-500 line-through" : "text-slate-300"}>
                      {item.content}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : summary ? (
            <div className="mt-0.5 text-[10px] text-slate-400">{summary}</div>
          ) : null}
        </div>
      </div>
    );
  }

  if (event.kind === "reasoning") {
    const text = (event.text ?? event.detail ?? "").trim();
    if (!text) return null;
    return (
      <div className="flex items-start gap-2">
        <span className="mt-[2px] shrink-0 text-slate-600">✻</span>
        <div className="max-h-40 min-w-0 flex-1 overflow-auto whitespace-pre-wrap break-words text-[10px] italic text-slate-500">
          {text}
        </div>
      </div>
    );
  }

  if (event.kind === "permission") {
    return (
      <div className="flex items-start gap-2">
        <span className="mt-[2px] shrink-0 text-amber-400">●</span>
        <div className="min-w-0 flex-1">
          <div className="text-amber-300">Approbation requise</div>
          {event.detail ? (
            <pre className="mono mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words text-[10px] text-amber-200/70">
              {event.detail}
            </pre>
          ) : null}
        </div>
      </div>
    );
  }

  if (event.kind === "error") {
    return (
      <div className="flex items-start gap-2 text-red-400">
        <span className="mt-[2px] shrink-0">✕</span>
        <div className="min-w-0 flex-1 whitespace-pre-wrap break-words">{event.detail || event.title}</div>
      </div>
    );
  }

  if (event.kind === "status") {
    if (event.title === "Agent terminé") {
      return (
        <div className="flex items-center gap-2 text-[10px] text-emerald-400">
          <span>✓</span>
          <span>Terminé</span>
        </div>
      );
    }
    if (event.title === "Agent interrompu") {
      return (
        <div className="flex items-center gap-2 text-[10px] text-amber-400">
          <span>■</span>
          <span>Interrompu</span>
        </div>
      );
    }
    if (/échec/i.test(event.title)) {
      return (
        <div className="flex items-start gap-2 text-[10px] text-red-400">
          <span className="shrink-0">✕</span>
          <span className="min-w-0 whitespace-pre-wrap break-words">
            {event.detail || event.title}
          </span>
        </div>
      );
    }
    return (
      <div className="flex items-start gap-2 text-[10px] text-slate-500">
        <span className="shrink-0">●</span>
        <span className="min-w-0 whitespace-pre-wrap break-words">
          {event.title}
          {event.detail ? ` · ${event.detail}` : ""}
        </span>
      </div>
    );
  }

  return null;
}

function AgentTranscript({
  events,
  output,
  running,
  agentLabel,
  showLog = false,
  onToggleLog,
}: {
  events: AgentTraceEvent[];
  output: string;
  running: boolean;
  agentLabel: string;
  showLog?: boolean;
  onToggleLog?: () => void;
}) {
  const visible = events.filter((event) => {
    if (event.kind === "step") return false;
    if (event.kind === "status" && event.title === "Démarrage de l'agent") return false;
    return true;
  });
  const assistantEvents = visible.filter((event) => event.kind === "assistant" || event.kind === "error");
  const toolEvents = visible.filter((event) => event.kind !== "assistant" && event.kind !== "error" && event.kind !== "status");
  const statusEvents = visible.filter((event) => event.kind === "status");
  const rawOutput = output.trimEnd();
  const hasReport = assistantEvents.length > 0 || Boolean(rawOutput);
  const showJournal = running || !hasReport;
  const logOpen = running || showLog;

  return (
    <div className="space-y-3 text-[12px] leading-relaxed text-slate-200">
      {assistantEvents.map((event) => (
        event.kind === "assistant" && (event.text || event.detail)
          ? <MarkdownContent key={event.id} text={event.text ?? event.detail ?? ""} />
          : <AgentTranscriptItem key={event.id} event={event} />
      ))}
      {!assistantEvents.length && rawOutput ? (
        <MarkdownContent text={rawOutput} />
      ) : null}

      {showJournal && (toolEvents.length > 0 || statusEvents.length > 0) && (
        <div className="border-t border-slate-800/80 pt-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={running ? undefined : onToggleLog}
              className={`flex items-center gap-1.5 text-[10px] font-medium text-slate-400 ${running ? "cursor-default" : "hover:text-slate-200"}`}
            >
              <span>{logOpen ? "▾" : "▸"}</span>
              <span>{running ? "Journal en cours" : "Journal technique"} ({toolEvents.length + statusEvents.length} étape(s))</span>
            </button>
            <span className="text-[9px] text-slate-600">Outils et contrôles</span>
          </div>
          {logOpen && (
            <div className="mono mt-2 space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11px] text-slate-400">
              {toolEvents.map((event) => (
                <AgentTranscriptItem key={event.id} event={event} />
              ))}
              {statusEvents.map((event) => (
                <AgentTranscriptItem key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      )}

      {running ? (
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <Loader2 size={13} className="animate-spin text-sky-400" />
          <span>{agentLabel} travaille…</span>
        </div>
      ) : null}
    </div>
  );
}
