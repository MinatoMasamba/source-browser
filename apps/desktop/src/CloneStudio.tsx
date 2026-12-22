import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Crosshair, Eye, Layers, Minus, Plus, RefreshCw, X } from "lucide-react";
import ResizeHandle from "./ResizeHandle";

const Webview: any = "webview";

const PHASES = [
  "Inventaire des pages",
  "Extraction géométrique",
  "Reconstruction des conteneurs",
  "Positionnement des composants",
  "Validation de la coquille",
  "Application des couleurs",
  "Reconstruction typographique",
  "Bordures, courbures et ombres",
  "Icônes, images et ressources",
  "Graphiques et composants complexes",
  "Animations et interactions",
  "Responsive design",
  "Validation finale",
];

type ViewMode = "split" | "overlay" | "diff";

interface CloneStudioProps {
  sourceType: string;
  referenceUrl: string;
  referencePath: string;
  referenceImage: string | null;
  targetTech: string;
  targetUrl: string;
  deviceSize: { width: number; height: number } | null;
  viewportLabel?: string;
  inspectEnabled?: boolean;
  onTargetReady?: (view: any) => void;
  onClose: () => void;
  onSendToAgent?: (task: string) => void;
}

interface CloneVersion {
  id: string;
  label: string;
  capturedAt: string;
  dataUrl?: string;
}

type CaptureWebview = HTMLElement & {
  capturePage?: () => Promise<{ toDataURL?: () => string }>;
  reload?: () => void;
};

function usePanelSize() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!node) return;
    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, size] as const;
}

export default function CloneStudio({
  sourceType,
  referenceUrl,
  referencePath,
  referenceImage,
  targetTech,
  targetUrl,
  deviceSize,
  viewportLabel,
  inspectEnabled = false,
  onTargetReady,
  onClose,
  onSendToAgent,
}: CloneStudioProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [splitPercent, setSplitPercent] = useState(50);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(100);
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [syncScroll, setSyncScroll] = useState(true);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [versions, setVersions] = useState<CloneVersion[]>([]);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [refKey, setRefKey] = useState(0);
  const [targetKey, setTargetKey] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const targetRef = useRef<CaptureWebview | null>(null);
  const refScrollRef = useRef<HTMLDivElement | null>(null);
  const targetScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollingRef = useRef<"ref" | "target" | null>(null);
  const [setRefPanelNode, refPanelSize] = usePanelSize();
  const [setTargetPanelNode, targetPanelSize] = usePanelSize();

  const resizeSplit = useCallback((delta: number) => {
    const containerWidth = splitContainerRef.current?.clientWidth ?? 0;
    if (containerWidth <= 0) return;
    setSplitPercent((prev) => Math.min(80, Math.max(20, prev + (delta / containerWidth) * 100)));
  }, []);

  const setRefBody = useCallback(
    (node: HTMLDivElement | null) => {
      refScrollRef.current = node;
      setRefPanelNode(node);
    },
    [setRefPanelNode],
  );
  const setTargetBody = useCallback(
    (node: HTMLDivElement | null) => {
      targetScrollRef.current = node;
      setTargetPanelNode(node);
    },
    [setTargetPanelNode],
  );

  useEffect(() => {
    const view = targetRef.current;
    if (!view) return;
    const handleReady = () => onTargetReady?.(view);
    view.addEventListener("dom-ready", handleReady);
    return () => view.removeEventListener("dom-ready", handleReady);
  }, [onTargetReady, targetKey, viewMode]);

  const isReferenceUrl =
    (sourceType === "url" || sourceType === "figma") && /^(https?:|file:)/.test(referenceUrl.trim());
  const referenceLabel =
    sourceType === "image"
      ? referencePath || "Image de référence"
      : sourceType === "figma"
        ? referenceUrl || "Maquette Figma"
        : referenceUrl || referencePath || "Référence";
  const referenceAvailable = Boolean(referenceImage || isReferenceUrl);

  const handleScroll = (side: "ref" | "target") => (event: React.UIEvent<HTMLDivElement>) => {
    if (!syncScroll) return;
    if (scrollingRef.current && scrollingRef.current !== side) return;
    scrollingRef.current = side;
    const other = side === "ref" ? targetScrollRef.current : refScrollRef.current;
    if (other) {
      other.scrollTop = event.currentTarget.scrollTop;
      other.scrollLeft = event.currentTarget.scrollLeft;
    }
    requestAnimationFrame(() => {
      if (scrollingRef.current === side) scrollingRef.current = null;
    });
  };

  const handlePointer = (event: React.MouseEvent<HTMLDivElement>, displayScale: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setCoords({
      x: Math.max(0, Math.round((event.clientX - rect.left) / displayScale)),
      y: Math.max(0, Math.round((event.clientY - rect.top) / displayScale)),
    });
  };

  const reloadReference = () => {
    setRefKey((prev) => prev + 1);
    setNotice("Référence rechargée");
  };

  const captureVersion = async () => {
    if (capturing) return;
    setCapturing(true);
    let dataUrl: string | undefined;
    try {
      const image = await targetRef.current?.capturePage?.();
      dataUrl = image?.toDataURL?.();
    } catch {
      dataUrl = undefined;
    }
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : String(Date.now());
    const version: CloneVersion = {
      id,
      label: `v${versions.length + 1} · Phase ${phaseIndex + 1}`,
      capturedAt: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      dataUrl,
    };
    setVersions((prev) => [version, ...prev].slice(0, 12));
    setCapturing(false);
    setNotice(`Version ${version.label} capturée`);
  };

  const sendToAgent = () => {
    const lines = [
      "Clone Studio — reconstruction visuelle guidée par mesures.",
      `Phase actuelle : ${phaseIndex + 1}/13 — ${PHASES[phaseIndex]}.`,
      `Source : ${sourceType} — ${referenceLabel}.`,
      `Technologie cible : ${targetTech}.`,
      `URL cible : ${targetUrl}.`,
      `Viewport : ${viewportLabel ?? (deviceSize ? `${deviceSize.width}×${deviceSize.height}` : "Desktop")}.`,
      "Analyse la référence, produis un UI Blueprint mesuré (géométrie, styles calculés, hiérarchie, provenance et confiance), puis reconstruis progressivement en validant chaque phase avant de passer aux détails graphiques.",
    ];
    onSendToAgent?.(lines.join("\n"));
  };

  const gridStyle = showGrid
    ? {
        backgroundImage:
          "linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }
    : undefined;

  const getFrame = (panel: { width: number; height: number }) => {
    const panelW = panel.width || 320;
    const panelH = panel.height || 240;
    const padding = 20;
    if (deviceSize) {
      const fit = Math.max(
        0.1,
        Math.min(1, (panelW - padding) / deviceSize.width, (panelH - padding) / deviceSize.height),
      );
      const displayScale = fit * (zoom / 100);
      const outerW = deviceSize.width * displayScale;
      const outerH = deviceSize.height * displayScale;
      return {
        frameW: deviceSize.width,
        frameH: deviceSize.height,
        displayScale,
        outerW,
        outerH,
        canvasW: Math.max(panelW, outerW + padding),
        canvasH: Math.max(panelH, outerH + padding),
      };
    }
    const frameW = Math.max(160, panelW - padding);
    const frameH = Math.max(120, panelH - padding);
    const displayScale = zoom / 100;
    const outerW = frameW * displayScale;
    const outerH = frameH * displayScale;
    return {
      frameW,
      frameH,
      displayScale,
      outerW,
      outerH,
      canvasW: Math.max(panelW, outerW + padding),
      canvasH: Math.max(panelH, outerH + padding),
    };
  };

  const referenceContent = referenceImage ? (
    <img
      src={referenceImage}
      alt="Référence Clone Studio"
      className="h-full w-full bg-slate-950 object-contain"
      draggable={false}
    />
  ) : isReferenceUrl ? (
    <Webview
      key={`ref-${refKey}`}
      src={referenceUrl}
      partition="persist:source-browser"
      className="h-full w-full"
    />
  ) : (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-950/60 p-6 text-center text-[11px] text-slate-500">
      <Layers size={22} className="text-slate-600" />
      <div>Aucune référence affichable pour cette source.</div>
      <div className="mono max-w-full truncate rounded bg-slate-900 px-2 py-1 text-[10px] text-slate-400">
        {referenceLabel || "Sélectionnez une source dans Clone Studio"}
      </div>
    </div>
  );

  const targetWebview = (
    <Webview
      key={`target-${targetKey}`}
      ref={targetRef as any}
      src={targetUrl}
      partition="persist:source-browser"
      className="h-full w-full"
    />
  );

  const targetContent = (
    <>
      {targetWebview}
      {viewMode !== "split" && referenceAvailable ? (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            opacity: viewMode === "overlay" ? 0.5 : 0.85,
            mixBlendMode: viewMode === "diff" ? "difference" : "normal",
          }}
        >
          {referenceContent}
        </div>
      ) : null}
    </>
  );

  const renderFrame = (
    panelSize: { width: number; height: number },
    content: React.ReactNode,
    options: {
      bodyRef: (node: HTMLDivElement | null) => void;
      side: "ref" | "target";
      banner?: boolean;
    },
  ) => {
    const frame = getFrame(panelSize);
    return (
      <div
        ref={options.bodyRef}
        onScroll={handleScroll(options.side)}
        className="relative min-h-0 flex-1 overflow-auto bg-[#111c33]"
      >
        <div
          style={{ width: frame.canvasW, height: frame.canvasH }}
          className="flex items-center justify-center"
        >
          <div
            className="relative shrink-0"
            style={{ width: frame.outerW, height: frame.outerH }}
            onMouseMove={(event) => handlePointer(event, frame.displayScale)}
            onMouseLeave={() => setCoords(null)}
          >
            <div
              className="relative overflow-hidden border border-slate-700/80 bg-slate-950 shadow-2xl"
              style={{
                width: frame.frameW,
                height: frame.frameH,
                transform: `scale(${frame.displayScale})`,
                transformOrigin: "top left",
              }}
            >
              {content}
              {gridStyle ? (
                <div className="pointer-events-none absolute inset-0" style={gridStyle} />
              ) : null}
              {options.banner && inspectEnabled ? (
                <div className="pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full border border-orange-400/50 bg-slate-950/90 px-2 py-0.5 text-[10px] text-orange-200 shadow-lg">
                  Inspection active — cliquez dans le rendu pour sélectionner
                </div>
              ) : null}
            </div>
            {showRulers ? (
              <>
                <div
                  className="pointer-events-none absolute left-0 right-0 top-0 z-20 h-3 border-b border-slate-700/70 bg-slate-950/80"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(to right, rgba(148,163,184,0.55) 0 1px, transparent 1px 10px)",
                  }}
                />
                <div
                  className="pointer-events-none absolute bottom-0 left-0 top-0 z-20 w-3 border-r border-slate-700/70 bg-slate-950/80"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, rgba(148,163,184,0.55) 0 1px, transparent 1px 10px)",
                  }}
                />
                <div className="pointer-events-none absolute left-0 top-0 z-30 h-3 w-3 border-b border-r border-slate-500 bg-slate-900" />
              </>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  const panelHeader = (title: string, subtitle: string, right?: React.ReactNode) => (
    <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#0f172a] px-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">{title}</span>
        <span className="mono truncate text-[9px] text-slate-600">{subtitle}</span>
      </div>
      {right}
    </div>
  );

  return (
    <div className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#0b1220]">
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#0d1526] px-2 py-1.5">
        <div className="flex items-center gap-1.5 pr-1">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-sky-500/15 text-sky-300">
            <Layers size={14} />
          </div>
          <span className="text-xs font-semibold text-slate-100">Clone Studio</span>
        </div>
        <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9px] uppercase text-sky-300">
          {sourceType || "url"}
        </span>
        <span className="rounded border border-slate-700 bg-slate-800/60 px-1.5 py-0.5 text-[9px] text-slate-400">
          cible : {targetTech}
        </span>
        <span className="rounded border border-slate-700 bg-slate-800/60 px-1.5 py-0.5 text-[9px] text-slate-300">
          {viewportLabel ?? (deviceSize ? `${deviceSize.width}×${deviceSize.height}` : "Desktop")}
        </span>

        <div className="flex items-center gap-0.5 rounded border border-slate-800 bg-slate-900/60 p-0.5">
          {(
            [
              { id: "split", label: "Côte à côte" },
              { id: "overlay", label: "Superposition" },
              { id: "diff", label: "Différence" },
            ] as Array<{ id: ViewMode; label: string }>
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={`rounded px-1.5 py-1 text-[10px] ${
                viewMode === mode.id
                  ? "bg-sky-500/20 text-sky-200"
                  : "text-slate-500 hover:text-slate-200"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 rounded border border-slate-800 bg-slate-900/60 p-0.5">
          <button
            type="button"
            title="Zoom arrière"
            onClick={() => setZoom((value) => Math.max(25, value - 10))}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Minus size={11} />
          </button>
          <button
            type="button"
            title="Réinitialiser le zoom"
            onClick={() => setZoom(100)}
            className="min-w-9 rounded px-1 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
          >
            {zoom}%
          </button>
          <button
            type="button"
            title="Zoom avant"
            onClick={() => setZoom((value) => Math.min(200, value + 10))}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Plus size={11} />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setShowGrid((value) => !value)}
            className={`rounded border px-1.5 py-1 text-[10px] ${
              showGrid
                ? "border-sky-500/40 bg-sky-500/15 text-sky-200"
                : "border-slate-800 bg-slate-900/60 text-slate-500 hover:text-slate-200"
            }`}
          >
            Grille
          </button>
          <button
            type="button"
            onClick={() => setShowRulers((value) => !value)}
            className={`rounded border px-1.5 py-1 text-[10px] ${
              showRulers
                ? "border-sky-500/40 bg-sky-500/15 text-sky-200"
                : "border-slate-800 bg-slate-900/60 text-slate-500 hover:text-slate-200"
            }`}
          >
            Règles
          </button>
          <button
            type="button"
            onClick={() => setSyncScroll((value) => !value)}
            className={`rounded border px-1.5 py-1 text-[10px] ${
              syncScroll
                ? "border-sky-500/40 bg-sky-500/15 text-sky-200"
                : "border-slate-800 bg-slate-900/60 text-slate-500 hover:text-slate-200"
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <RefreshCw size={10} /> Synchro
            </span>
          </button>
        </div>

        <div className="mono flex min-w-28 items-center gap-1 rounded border border-slate-800 bg-slate-950/60 px-1.5 py-1 text-[10px] text-slate-400">
          <Crosshair size={10} className="shrink-0 text-sky-400" />
          {coords ? `${coords.x} × ${coords.y} px` : "coordonnées"}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={reloadReference}
            title="Recharger la référence"
            className="rounded border border-slate-700 bg-slate-800/60 p-1.5 text-slate-300 hover:border-sky-500/50 hover:text-sky-200"
          >
            <RefreshCw size={11} />
          </button>
          <button
            type="button"
            onClick={() => setTargetKey((value) => value + 1)}
            title="Recharger le rendu cible"
            className="rounded border border-slate-700 bg-slate-800/60 p-1.5 text-slate-300 hover:border-sky-500/50 hover:text-sky-200"
          >
            <Eye size={11} />
          </button>
          <button
            type="button"
            onClick={captureVersion}
            disabled={capturing}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800/60 px-1.5 py-1.5 text-[10px] text-slate-300 hover:border-sky-500/50 hover:text-sky-200 disabled:opacity-50"
          >
            <Camera size={11} /> {capturing ? "Capture…" : "Capturer"}
          </button>
          {onSendToAgent && (
            <button
              type="button"
              onClick={sendToAgent}
              className="flex items-center gap-1 rounded bg-sky-600 px-2 py-1.5 text-[10px] font-medium text-white hover:bg-sky-500"
            >
              Envoyer à l'agent
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Fermer Clone Studio"
            className="rounded border border-slate-700 bg-slate-800/60 p-1.5 text-slate-300 hover:border-red-500/50 hover:text-red-300"
          >
            <X size={11} />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-1.5">
        {viewMode === "split" ? (
          <div
            ref={splitContainerRef}
            className="grid min-h-0 flex-1 overflow-hidden"
            style={{ gridTemplateColumns: `minmax(0, ${splitPercent}fr) 6px minmax(0, ${100 - splitPercent}fr)` }}
          >
            <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#0f172a]">
              {panelHeader(
                "Référence originale",
                referenceLabel,
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">
                  {sourceType}
                </span>,
              )}
              {renderFrame(refPanelSize, referenceContent, {
                bodyRef: setRefBody,
                side: "ref",
              })}
            </section>

            <ResizeHandle
              label="Redimensionner la comparaison référence / rendu"
              valueNow={splitPercent}
              valueMin={20}
              valueMax={80}
              onDelta={resizeSplit}
              onReset={() => setSplitPercent(50)}
            />

            <section className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#0f172a]">
              {panelHeader(
                "Rendu reconstruit",
                targetUrl,
                <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                  réel
                </span>,
              )}
              {renderFrame(targetPanelSize, targetContent, {
                bodyRef: setTargetBody,
                side: "target",
                banner: true,
              })}
            </section>
          </div>
        ) : (
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#0f172a]">
            {panelHeader(
              "Comparaison",
              targetUrl,
              <span className="shrink-0 rounded bg-pink-500/15 px-1.5 py-0.5 text-[9px] text-pink-300">
                {viewMode === "overlay" ? "superposition 50 %" : "différence"}
              </span>,
            )}
            {renderFrame(targetPanelSize, targetContent, {
              bodyRef: setTargetBody,
              side: "target",
              banner: true,
            })}
          </section>
        )}

        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-[#0d1526] px-2 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
            <CheckCircle2 size={11} className="text-sky-400" />
            <span className="font-semibold">Phase {phaseIndex + 1} / 13</span>
            <span className="text-slate-500">{PHASES[phaseIndex]}</span>
          </div>
          <div className="h-1 w-24 overflow-hidden rounded bg-slate-800">
            <div
              className="h-full rounded bg-sky-400 transition-[width]"
              style={{ width: `${((phaseIndex + 1) / PHASES.length) * 100}%` }}
            />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
            {PHASES.map((phase, index) => (
              <button
                key={phase}
                type="button"
                title={`${index + 1}. ${phase}`}
                onClick={() => setPhaseIndex(index)}
                className={`h-5 w-5 shrink-0 rounded text-[9px] ${
                  index === phaseIndex
                    ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                    : index < phaseIndex
                      ? "bg-emerald-500/10 text-emerald-300/80 hover:bg-emerald-500/20"
                      : "bg-slate-800/60 text-slate-500 hover:text-slate-200"
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[9px] uppercase tracking-wide text-slate-600">Versions</span>
            {versions.length ? (
              <div className="flex items-center gap-1">
                {versions.slice(0, 5).map((version) => (
                  <button
                    key={version.id}
                    type="button"
                    title={`${version.label} · ${version.capturedAt}`}
                    className="h-7 w-10 overflow-hidden rounded border border-slate-700 bg-slate-950 hover:border-sky-500/60"
                  >
                    {version.dataUrl ? (
                      <img src={version.dataUrl} alt={version.label} className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-[8px] text-slate-500">
                        {version.label.split(" ")[0]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-[9px] text-slate-600">aucune</span>
            )}
          </div>
          {notice && <span className="text-[9px] text-emerald-300">{notice}</span>}
        </div>
      </div>
    </div>
  );
}
