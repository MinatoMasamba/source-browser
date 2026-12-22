import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  History,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type {
  DesignCatalogQuery,
  DesignCatalogResult,
  DesignDetail,
  DesignImportEntry,
  DesignResource,
} from "./types";

interface DesignLibraryProps {
  onClose: () => void;
  onAddToPrompt: (prompt: string) => void;
  onClone: (resource: DesignResource) => void;
}

interface PickedResource {
  id: string;
  name: string;
  format: string;
}

const SOURCE_FAMILY_LABELS: Record<string, string> = {
  interne: "Interne",
  maquettes: "Maquettes",
  composants: "Composants",
  "design-systems": "Design systems",
  templates: "Templates",
  mobile: "Mobile",
  desktop: "Desktop",
  graphiques: "Graphiques",
  animations: "Animations",
  icones: "Icônes",
  skills: "Agent Skills",
  autre: "Autres",
};

const ACTION_LABELS: Record<string, string> = {
  view: "Consultation",
  favorite: "Ajout aux favoris",
  unfavorite: "Retrait des favoris",
  prompt: "Prompt préparé",
  clone: "Clone Studio",
  open: "Source ouverte",
  "collection-create": "Collection créée",
  "collection-add": "Ajout à une collection",
  "collection-remove": "Retrait d'une collection",
  "collection-delete": "Collection supprimée",
  import: "Import local",
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function formatTime(value?: string) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  } catch {
    return "";
  }
}

export default function DesignLibrary({ onClose, onAddToPrompt, onClone }: DesignLibraryProps) {
  const api = typeof window !== "undefined" ? window.sourceBrowser : undefined;
  const [data, setData] = useState<DesignCatalogResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [subcategory, setSubcategory] = useState("");
  const [resourceKind, setResourceKind] = useState("");
  const [type, setType] = useState("");
  const [format, setFormat] = useState("");
  const [color, setColor] = useState("");
  const [technology, setTechnology] = useState("");
  const [platform, setPlatform] = useState("");
  const [style, setStyle] = useState("");
  const [theme, setTheme] = useState("");
  const [license, setLicense] = useState("");
  const [pricing, setPricing] = useState("");
  const [connectorStatus, setConnectorStatus] = useState("");
  const [sort, setSort] = useState("");
  const [collectionId, setCollectionId] = useState<number | null>(null);
  const [toggles, setToggles] = useState({
    responsive: false,
    animations: false,
    codeAvailable: false,
    cloneCompatible: false,
    importable: false,
    favoritesOnly: false,
  });

  const [imports, setImports] = useState<DesignImportEntry[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DesignDetail | null>(null);
  const [picked, setPicked] = useState<PickedResource[]>([]);
  const [compareResources, setCompareResources] = useState<DesignResource[]>([]);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [newCollection, setNewCollection] = useState("");
  const [collectionTarget, setCollectionTarget] = useState("");
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [sourceFamily, setSourceFamily] = useState("all");
  const [compareOpen, setCompareOpen] = useState(false);

  const query = useMemo<DesignCatalogQuery>(
    () => ({
      q,
      categories: category === "all" ? [] : [category],
      subcategories: subcategory ? [subcategory] : undefined,
      resourceKinds: resourceKind ? [resourceKind] : undefined,
      type: type || undefined,
      formats: format ? [format] : undefined,
      colors: color ? [color] : undefined,
      technologies: technology ? [technology] : undefined,
      platforms: platform ? [platform] : undefined,
      styles: style ? [style] : undefined,
      themes: theme ? [theme] : undefined,
      licenses: license ? [license] : undefined,
      pricing: pricing ? [pricing] : undefined,
      connectorStatus: connectorStatus ? [connectorStatus] : undefined,
      responsive: toggles.responsive || undefined,
      animations: toggles.animations || undefined,
      codeAvailable: toggles.codeAvailable || undefined,
      cloneCompatible: toggles.cloneCompatible || undefined,
      importable: toggles.importable || undefined,
      favoritesOnly: toggles.favoritesOnly || undefined,
      collectionId: collectionId ?? undefined,
      sort: sort || undefined,
    }),
    [
      q,
      category,
      subcategory,
      resourceKind,
      type,
      format,
      color,
      technology,
      platform,
      style,
      theme,
      license,
      pricing,
      connectorStatus,
      toggles,
      collectionId,
      sort,
    ],
  );

  const fetchCatalog = useCallback(
    async (nextQuery: DesignCatalogQuery, { silent = false } = {}) => {
      if (!api) return;
      if (!silent) setLoading(true);
      try {
        const result = await api.designCatalog(nextQuery);
        setData(result);
        setImports(result.imports ?? []);
        setError(null);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    if (!api) {
      setError("API Electron indisponible : lancez l'application via Electron.");
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void fetchCatalog(query);
    }, 180);
    return () => clearTimeout(timer);
  }, [api, fetchCatalog, query]);

  const categories = data?.categories ?? [];
  const collections = data?.collections ?? [];
  const activeCategory = categories.find((entry) => entry.id === category) ?? null;
  const activeFilterCount =
    [
      subcategory,
      resourceKind,
      type,
      format,
      color,
      technology,
      platform,
      style,
      theme,
      license,
      pricing,
      connectorStatus,
      sort,
    ].filter(Boolean).length +
    Object.values(toggles).filter(Boolean).length +
    (collectionId !== null ? 1 : 0);
  const subcategoryOptions = activeCategory?.resourceSubcategories?.length
    ? activeCategory.resourceSubcategories
    : data?.facets.subcategories ?? [];
  const colorLabels = new Map((data?.facets.colors ?? []).map((entry) => [entry.value, entry.label]));
  const kindLabels = new Map((data?.facets.resourceKinds ?? []).map((entry) => [entry.value, entry.label]));
  const sourceFamilies = [...new Set((data?.connectors ?? []).map((entry) => entry.family ?? "autre"))].sort((a, b) =>
    (SOURCE_FAMILY_LABELS[a] ?? a).localeCompare(SOURCE_FAMILY_LABELS[b] ?? b, "fr"),
  );
  const visibleSources = [...(data?.connectors ?? [])]
    .filter((entry) => sourceFamily === "all" || (entry.family ?? "autre") === sourceFamily)
    .sort(
      (a, b) =>
        Number(b.status === "connected") - Number(a.status === "connected") ||
        a.name.localeCompare(b.name, "fr"),
    );

  const openDetail = async (resource: DesignResource | string) => {
    if (!api) return;
    const id = typeof resource === "string" ? resource : resource.id;
    setDetailId(id);
    setDetail(null);
    try {
      const result = await api.designGet({ id, record: true });
      setDetail(result);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const toggleFavorite = async (resource: DesignResource) => {
    if (!api) return;
    try {
      const result = await api.designToggleFavorite(resource.id);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              favoriteIds: result.favoriteIds,
              resource: { ...prev.resource, favorite: result.favoriteIds.includes(prev.resource.id) },
              related: prev.related.map((entry) => ({ ...entry, favorite: result.favoriteIds.includes(entry.id) })),
            }
          : prev,
      );
      await fetchCatalog(query, { silent: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const togglePicked = (resource: DesignResource) => {
    setPicked((prev) =>
      prev.some((entry) => entry.id === resource.id)
        ? prev.filter((entry) => entry.id !== resource.id)
        : [...prev, { id: resource.id, name: resource.name, format: resource.format }],
    );
  };

  const toggleCompare = (resource: DesignResource) => {
    setCompareResources((prev) =>
      prev.some((entry) => entry.id === resource.id)
        ? prev.filter((entry) => entry.id !== resource.id)
        : [...prev.slice(-2), resource],
    );
  };

  const preparePrompt = async () => {
    if (!api || !picked.length) return;
    setBusy("prompt");
    setError(null);
    try {
      const result = await api.designPrompt({ resourceIds: picked.map((entry) => entry.id), instruction: "" });
      onAddToPrompt(result.prompt);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const openSource = async (resource: DesignResource) => {
    if (!api || !resource.url) return;
    try {
      await api.openExternal(resource.url);
      void api.designRecord({ resourceId: resource.id, action: "open", metadata: { url: resource.url } });
      setNotice("Source ouverte dans le navigateur externe.");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const cloneResource = (resource: DesignResource) => {
    if (!resource.cloneCompatible || !resource.url) return;
    void api?.designRecord({ resourceId: resource.id, action: "clone", metadata: { url: resource.url } });
    onClone(resource);
  };

  const copyCode = async (resource: DesignResource) => {
    if (!resource.code) return;
    try {
      await navigator.clipboard.writeText(resource.code);
      setNotice("Extrait de code copié.");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const importResource = async (resource: DesignResource) => {
    if (!api || !resource.importable) return;
    setBusy(`import:${resource.id}`);
    setError(null);
    try {
      const result = await api.designImport({ resourceId: resource.id });
      setImports(result.imports);
      setNotice(
        `Import local enregistré · empreinte ${result.imported.fingerprint?.slice(0, 12) ?? "inconnue"}…`,
      );
      await fetchCatalog(query, { silent: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const createCollection = async () => {
    if (!api || !newCollection.trim()) return;
    setBusy("collection");
    try {
      const result = await api.designCollectionCreate({ name: newCollection.trim() });
      setData((prev) => (prev ? { ...prev, collections: result.collections } : prev));
      setCollectionTarget(String(result.collection.id));
      setNewCollection("");
      setCollectionsOpen(false);
      setNotice(`Collection « ${result.collection.name} » créée.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const addToCollection = async (resourceId: string) => {
    if (!api || !collectionTarget) return;
    try {
      const result = await api.designCollectionAdd({ collectionId: Number(collectionTarget), resourceId });
      setData((prev) => (prev ? { ...prev, collections: result.collections } : prev));
      const name = collections.find((entry) => entry.id === Number(collectionTarget))?.name ?? "collection";
      setNotice(`Ajouté à « ${name} ».`);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeFromCollection = async (id: number) => {
    if (!api) return;
    try {
      const result = await api.designCollectionDelete(id);
      setData((prev) => (prev ? { ...prev, collections: result.collections } : prev));
      if (collectionId === id) setCollectionId(null);
      if (collectionTarget === String(id)) setCollectionTarget("");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const clearFilters = () => {
    setSubcategory("");
    setResourceKind("");
    setType("");
    setFormat("");
    setColor("");
    setTechnology("");
    setPlatform("");
    setStyle("");
    setTheme("");
    setLicense("");
    setPricing("");
    setConnectorStatus("");
    setSort("");
    setCollectionId(null);
    setToggles({
      responsive: false,
      animations: false,
      codeAvailable: false,
      cloneCompatible: false,
      importable: false,
      favoritesOnly: false,
    });
  };

  const selectCategory = (id: string) => {
    setCategory(id);
    setSubcategory("");
    setCollectionId(null);
    setToggles((prev) => ({ ...prev, favoritesOnly: false }));
  };

  const selectFavorites = () => {
    setCollectionId(null);
    setToggles((prev) => ({ ...prev, favoritesOnly: !prev.favoritesOnly }));
  };

  const selectCollection = (id: number) => {
    setCollectionId((prev) => (prev === id ? null : id));
    setCategory("all");
    setSubcategory("");
    setToggles((prev) => ({ ...prev, favoritesOnly: false }));
  };

  const items = data?.items ?? [];
  const activeCollection = collections.find((entry) => entry.id === collectionId) ?? null;
  const lastImport = detailId ? imports.find((entry) => entry.resourceId === detailId) ?? null : null;

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#0b1220] text-slate-200">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0d1526] px-3 py-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/30 to-violet-500/25 text-sky-300">
          <LayoutGrid size={16} />
        </div>
        <div className="mr-2 min-w-0">
          <div className="text-sm font-semibold tracking-tight text-slate-100">Design Library</div>
          <div className="text-[10px] text-slate-500">Applications, maquettes, templates, composants et Agent Skills</div>
        </div>

        <div className="relative min-w-56 flex-1">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Rechercher une maquette, un composant, un style, une technologie…"
            className="w-full rounded-md border border-slate-700 bg-slate-950/60 py-1.5 pl-8 pr-8 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-500/70"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              title="Effacer la recherche"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="hidden items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/50 px-2 py-1 text-[10px] text-slate-400 lg:flex">
          <span className="flex items-center gap-1 text-emerald-300">
            <CheckCircle2 size={11} /> {data?.stats.sourcesConnected ?? 0} connectées
          </span>
          <span className="text-slate-700">·</span>
          <span className="flex items-center gap-1">
            <Link2 size={11} /> {data?.stats.sourcesLink ?? 0} liens externes
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSourcesOpen(true)}
          className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/60 hover:text-slate-100"
        >
          <Link2 size={12} /> Sources
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Fermer Design Library"
          aria-label="Fermer Design Library"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X size={16} />
        </button>
      </header>

      {error && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-900/60 bg-red-950/50 px-3 py-1.5 text-xs text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="rounded p-0.5 hover:bg-red-900/50">
            <X size={13} />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-56 shrink-0 flex-col border-r border-slate-800 bg-[#0d1526]">
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Explorer</span>
              <button type="button" onClick={() => void fetchCatalog(query, { silent: true })} title="Rafraîchir" className="rounded p-0.5 text-slate-500 hover:text-sky-300">
                <RefreshCw size={11} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  setCollectionId(null);
                  setToggles((prev) => ({ ...prev, favoritesOnly: false }));
                }}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] ${
                  category === "all" && !collectionId && !toggles.favoritesOnly
                    ? "bg-sky-500/15 text-sky-200"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <span>Toutes les références</span>
                <span className="text-[9px] text-slate-600">{data?.total ?? 0}</span>
              </button>
              <button
                type="button"
                onClick={selectFavorites}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] ${
                  toggles.favoritesOnly
                    ? "bg-amber-500/15 text-amber-200"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Star size={11} className={toggles.favoritesOnly ? "fill-amber-300 text-amber-300" : ""} /> Favoris
                </span>
                <span className="text-[9px] text-slate-600">{data?.favoriteIds.length ?? 0}</span>
              </button>
            </div>

            <div className="mb-1 mt-3 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Catégories</div>
            <div className="space-y-0.5">
              {categories.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  title={entry.description}
                  onClick={() => selectCategory(entry.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11px] ${
                    category === entry.id && !collectionId
                      ? "bg-sky-500/15 text-sky-200"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                  }`}
                >
                  <span className="truncate">{entry.label}</span>
                  <span className="shrink-0 text-[9px] text-slate-600">{entry.count}</span>
                </button>
              ))}
            </div>

            <div className="mb-1 mt-3 flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Collections</span>
              <button
                type="button"
                onClick={() => setCollectionsOpen((prev) => !prev)}
                title="Nouvelle collection"
                className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-sky-300"
              >
                <Plus size={12} />
              </button>
            </div>
            {collectionsOpen && (
              <div className="mb-2 space-y-1 rounded-md border border-slate-800 bg-slate-900/50 p-1.5">
                <input
                  value={newCollection}
                  onChange={(event) => setNewCollection(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void createCollection();
                  }}
                  placeholder="Nom de la collection"
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-sky-500/60"
                />
                <button
                  type="button"
                  disabled={!newCollection.trim() || busy === "collection"}
                  onClick={() => void createCollection()}
                  className="flex w-full items-center justify-center gap-1 rounded bg-sky-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-sky-500 disabled:opacity-40"
                >
                  <Plus size={10} /> Créer
                </button>
              </div>
            )}
            <div className="space-y-0.5">
              {collections.map((collection) => (
                <div key={collection.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectCollection(collection.id)}
                    className={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left text-[11px] ${
                      collectionId === collection.id
                        ? "bg-violet-500/15 text-violet-200"
                        : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                    }`}
                  >
                    <span className="truncate">{collection.name}</span>
                    <span className="shrink-0 text-[9px] text-slate-600">{collection.itemCount}</span>
                  </button>
                  <button
                    type="button"
                    title={`Supprimer ${collection.name}`}
                    onClick={() => {
                      if (window.confirm(`Supprimer la collection « ${collection.name} » ?`)) void removeFromCollection(collection.id);
                    }}
                    className="rounded p-1 text-slate-600 opacity-0 hover:bg-slate-800 hover:text-red-300 group-hover:opacity-100"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              ))}
              {!collections.length && <div className="px-2 py-1 text-[10px] text-slate-600">Aucune collection</div>}
            </div>

            <div className="mb-1 mt-3 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <Download size={11} /> Imports locaux
            </div>
            <div className="space-y-0.5">
              {imports.slice(0, 5).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!entry.resourceId}
                  title={entry.fingerprint ? `SHA-256 ${entry.fingerprint}` : undefined}
                  onClick={() => entry.resourceId && void openDetail(entry.resourceId)}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[10px] text-slate-500 hover:bg-slate-800/60 hover:text-slate-300 disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <span className="truncate">{entry.resourceId ?? "Ressource"}</span>
                  <span className="shrink-0 text-[9px] text-emerald-400/80">{formatTime(entry.createdAt)}</span>
                </button>
              ))}
              {!imports.length && <div className="px-2 py-1 text-[10px] text-slate-600">Aucun import local</div>}
            </div>

            <div className="mb-1 mt-3 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <History size={11} /> Historique
            </div>
            <div className="space-y-0.5">
              {(data?.history ?? []).slice(0, 8).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!entry.resourceId}
                  onClick={() => entry.resourceId && void openDetail(entry.resourceId)}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[10px] text-slate-500 hover:bg-slate-800/60 hover:text-slate-300 disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <span className="truncate">{ACTION_LABELS[entry.action] ?? entry.action}</span>
                  <span className="shrink-0 text-[9px] text-slate-600">{formatTime(entry.createdAt)}</span>
                </button>
              ))}
              {!data?.history?.length && <div className="px-2 py-1 text-[10px] text-slate-600">Aucune activité</div>}
            </div>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0b1220] px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Références choisies</span>
              {picked.map((entry) => (
                <span key={entry.id} className="flex max-w-48 items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-200">
                  <span className="truncate">{entry.name}</span>
                  <button
                    type="button"
                    title={`Retirer ${entry.name}`}
                    onClick={() => setPicked((prev) => prev.filter((item) => item.id !== entry.id))}
                    className="rounded-full p-0.5 text-sky-400 hover:bg-sky-500/20 hover:text-white"
                  >
                    <X size={9} />
                  </button>
                </span>
              ))}
              {!picked.length && <span className="text-[10px] text-slate-600">Cliquez « Choisir » sur une ou plusieurs références</span>}
            </div>
            {picked.length > 0 && (
              <button type="button" onClick={() => setPicked([])} className="rounded px-1.5 py-1 text-[10px] text-slate-500 hover:bg-slate-800 hover:text-slate-200">
                Vider
              </button>
            )}
            <button
              type="button"
              disabled={!picked.length || busy === "prompt"}
              onClick={() => void preparePrompt()}
              className="flex items-center gap-1.5 rounded-md bg-sky-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === "prompt" ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              Préparer le prompt ({picked.length})
            </button>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#0d1526] px-3 py-2">
            <select
              value={subcategory}
              onChange={(event) => setSubcategory(event.target.value)}
              className="max-w-44 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Sous-catégorie"
            >
              <option value="">Toutes sous-catégories</option>
              {subcategoryOptions.map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={resourceKind}
              onChange={(event) => setResourceKind(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Nature de ressource"
            >
              <option value="">Toutes natures</option>
              {(data?.facets.resourceKinds ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Type de ressource"
            >
              <option value="">Tous les types</option>
              {(data?.facets.types ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Format"
            >
              <option value="">Tous formats</option>
              {(data?.facets.formats ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Couleur dominante"
            >
              <option value="">Toutes couleurs</option>
              {(data?.facets.colors ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={technology}
              onChange={(event) => setTechnology(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Technologie"
            >
              <option value="">Toutes technologies</option>
              {(data?.facets.technologies ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={platform}
              onChange={(event) => setPlatform(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Plateforme"
            >
              <option value="">Toutes plateformes</option>
              {(data?.facets.platforms ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={style}
              onChange={(event) => setStyle(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Style"
            >
              <option value="">Tous styles</option>
              {(data?.facets.styles ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Thème"
            >
              <option value="">Tous thèmes</option>
              {(data?.facets.themes ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={license}
              onChange={(event) => setLicense(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Licence"
            >
              <option value="">Toutes licences</option>
              {(data?.facets.licenses ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={pricing}
              onChange={(event) => setPricing(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Tarif"
            >
              <option value="">Tous tarifs</option>
              {(data?.facets.pricing ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>
            <select
              value={connectorStatus}
              onChange={(event) => setConnectorStatus(event.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Statut de la source"
            >
              <option value="">Toutes sources</option>
              {(data?.facets.connectorStatus ?? []).map((facet) => (
                <option key={facet.value} value={facet.value}>
                  {facet.label} ({facet.count})
                </option>
              ))}
            </select>

            {(
              [
                ["responsive", "Responsive"],
                ["animations", "Animations"],
                ["codeAvailable", "Code"],
                ["cloneCompatible", "Clone Studio"],
                ["importable", "Importable"],
              ] as Array<[keyof typeof toggles, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setToggles((prev) => ({ ...prev, [key]: !prev[key] }))}
                className={`rounded-full border px-2 py-1 text-[10px] ${
                  toggles[key]
                    ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                    : "border-slate-700 bg-slate-900/50 text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="ml-auto rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
              title="Tri"
            >
              <option value="">Sélection éditoriale</option>
              <option value="name">Nom A–Z</option>
              <option value="source">Source</option>
              <option value="favorites">Favoris d'abord</option>
            </select>

            {compareResources.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="flex items-center gap-1 rounded-md border border-violet-500/50 bg-violet-500/15 px-2 py-1 text-[10px] text-violet-200 hover:bg-violet-500/25"
              >
                <Layers size={11} /> Comparer ({compareResources.length})
              </button>
            )}
            {(category !== "all" || activeFilterCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  clearFilters();
                }}
                className="rounded px-1.5 py-1 text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                Réinitialiser
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-xs font-semibold text-slate-200">
                  {activeCollection
                    ? `Collection · ${activeCollection.name}`
                    : toggles.favoritesOnly
                      ? "Favoris"
                      : activeCategory?.label ?? "Toutes les références UI/UX"}
                </h2>
                <p className="truncate text-[10px] text-slate-500">
                  {activeCollection?.description || activeCategory?.description || "Fiches normalisées · aucun aperçu synthétique, ouvrez la source pour voir le contenu réel."}
                </p>
              </div>
              <div className="shrink-0 text-[10px] text-slate-500">
                {loading ? <Loader2 size={12} className="animate-spin" /> : `${items.length} résultat${items.length > 1 ? "s" : ""} sur ${data?.total ?? 0}`}
              </div>
            </div>

            {notice && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-200">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice(null)} className="rounded p-0.5 hover:bg-emerald-500/20">
                  <X size={11} />
                </button>
              </div>
            )}

            {!loading && !data && error ? (
              <div className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <span>Impossible de charger la Design Library.</span>
                <button type="button" onClick={() => void fetchCatalog(query)} className="rounded border border-slate-700 px-2 py-1 text-[10px] hover:border-sky-500/60">
                  Réessayer
                </button>
              </div>
            ) : !loading && !items.length ? (
              <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                <Search size={20} className="text-slate-700" />
                <span>Aucune référence ne correspond à ces critères.</span>
                <button type="button" onClick={clearFilters} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/60">
                  Effacer les filtres
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((resource) => {
                  const isPicked = picked.some((entry) => entry.id === resource.id);
                  const isCompared = compareResources.some((entry) => entry.id === resource.id);
                  return (
                    <article
                      key={resource.id}
                      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-[#0d1526] transition-colors ${
                        detailId === resource.id ? "border-sky-500/60" : "border-slate-800 hover:border-slate-600"
                      }`}
                    >
                      <button type="button" onClick={() => void openDetail(resource)} className="block w-full text-left" aria-label={`Voir la fiche ${resource.name}`}>
                        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/30 px-2.5 py-1.5 pr-10 text-[9px] text-slate-500">
                          <span className="font-medium uppercase tracking-wide">{resource.format}</span>
                          <span className="truncate">Sans aperçu</span>
                        </div>
                        <div className="p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-slate-100">{resource.name}</div>
                              <div className="mt-0.5 flex items-center gap-1 truncate text-[9px] text-slate-500">
                                <span className={`inline-block h-1.5 w-1.5 rounded-full ${resource.connectorStatus === "connected" ? "bg-emerald-400" : "bg-amber-400"}`} />
                                {resource.sourceName} · {resource.format}
                              </div>
                            </div>
                            <span className="shrink-0 rounded bg-slate-800/80 px-1.5 py-0.5 text-[9px] text-slate-400">{resource.subcategory}</span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-slate-400">{resource.description}</p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {resource.technologies.slice(0, 3).map((tech) => (
                              <span key={tech} className="rounded bg-slate-800/70 px-1.5 py-0.5 text-[9px] text-slate-400">
                                {tech}
                              </span>
                            ))}
                            {resource.codeAvailable && <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] text-emerald-300">Code</span>}
                            {resource.availableLocally && <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[9px] text-sky-300">Local</span>}
                            {resource.colors.slice(0, 2).map((entry) => (
                              <span key={entry} className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-500">
                                {colorLabels.get(entry) ?? entry}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        title={resource.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                        aria-pressed={Boolean(resource.favorite)}
                        onClick={() => void toggleFavorite(resource)}
                        className={`absolute right-2 top-2 rounded-md border p-1 backdrop-blur ${
                          resource.favorite
                            ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                            : "border-slate-700/70 bg-slate-950/50 text-slate-400 hover:text-amber-300"
                        }`}
                      >
                        <Star size={12} className={resource.favorite ? "fill-amber-300" : ""} />
                      </button>

                      <div className="mt-auto flex items-center gap-1 border-t border-slate-800/80 p-2">
                        <button
                          type="button"
                          onClick={() => togglePicked(resource)}
                          className={`flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[10px] font-medium ${
                            isPicked
                              ? "bg-sky-600 text-white hover:bg-sky-500"
                              : "border border-slate-700 bg-slate-800/50 text-slate-300 hover:border-sky-500/60 hover:text-sky-200"
                          }`}
                        >
                          {isPicked ? <Check size={10} /> : <Plus size={10} />} {isPicked ? "Choisie" : "Choisir"}
                        </button>
                        <button
                          type="button"
                          title={isCompared ? "Retirer de la comparaison" : "Ajouter à la comparaison"}
                          onClick={() => toggleCompare(resource)}
                          className={`rounded border p-1 ${
                            isCompared
                              ? "border-violet-500/60 bg-violet-500/15 text-violet-200"
                              : "border-slate-700 bg-slate-800/50 text-slate-400 hover:text-violet-200"
                          }`}
                        >
                          <Layers size={11} />
                        </button>
                        {resource.url && (
                          <button
                            type="button"
                            title="Ouvrir la source externe"
                            onClick={() => void openSource(resource)}
                            className="rounded border border-slate-700 bg-slate-800/50 p-1 text-slate-400 hover:text-sky-200"
                          >
                            <ExternalLink size={11} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {detailId && (
          <aside className="flex w-96 shrink-0 flex-col border-l border-slate-800 bg-[#0d1526]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Fiche référence</span>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  setDetail(null);
                }}
                className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
                title="Fermer la fiche"
              >
                <X size={13} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {!detail ? (
                <div className="flex h-40 items-center justify-center text-xs text-slate-500">
                  <Loader2 size={14} className="mr-2 animate-spin" /> Chargement de la fiche…
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold leading-snug text-slate-100">{detail.resource.name}</h3>
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(detail.resource)}
                        title={detail.resource.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                        className={`shrink-0 rounded-md border p-1.5 ${
                          detail.resource.favorite
                            ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                            : "border-slate-700 text-slate-400 hover:text-amber-300"
                        }`}
                      >
                        <Star size={13} className={detail.resource.favorite ? "fill-amber-300" : ""} />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">{detail.resource.format}</span>
                      <span>{detail.resource.subcategory}</span>
                      <span className={detail.connector?.status === "connected" ? "text-emerald-300" : "text-amber-300"}>
                        {detail.connector?.status === "connected" ? "Source connectée" : "Lien externe"}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-3">
                    <div className="text-[10px] font-semibold text-slate-300">Aucun aperçu synthétique</div>
                    <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                      Pour ne pas injecter une fausse représentation dans le contexte, cette fiche ne transmet que les métadonnées, le lien source et le code réel disponibles.
                    </p>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-300">{detail.resource.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePicked(detail.resource)}
                      className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium ${
                        picked.some((entry) => entry.id === detail.resource.id)
                          ? "bg-sky-600 text-white hover:bg-sky-500"
                          : "border border-sky-500/50 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
                      }`}
                    >
                      {picked.some((entry) => entry.id === detail.resource.id) ? <Check size={12} /> : <Plus size={12} />}
                      {picked.some((entry) => entry.id === detail.resource.id) ? "Choisie pour le prompt" : "Choisir pour le prompt"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(detail.resource)}
                      className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] ${
                        compareResources.some((entry) => entry.id === detail.resource.id)
                          ? "border-violet-500/60 bg-violet-500/15 text-violet-200"
                          : "border-slate-700 text-slate-300 hover:text-violet-200"
                      }`}
                    >
                      <Layers size={12} /> Comparer
                    </button>
                  </div>

                  {detail.resource.cloneCompatible && detail.resource.url && (
                    <button
                      type="button"
                      onClick={() => cloneResource(detail.resource)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-md border border-violet-500/50 bg-violet-500/10 px-2 py-1.5 text-[11px] text-violet-200 hover:bg-violet-500/20"
                    >
                      <Layers size={12} /> Cloner dans Clone Studio
                    </button>
                  )}
                  {detail.resource.url && (
                    <button
                      type="button"
                      onClick={() => void openSource(detail.resource)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/60 px-2 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/60 hover:text-sky-200"
                    >
                      <ExternalLink size={12} /> Ouvrir la source réelle
                    </button>
                  )}
                  {detail.resource.importable ? (
                    <button
                      type="button"
                      disabled={busy === `import:${detail.resource.id}`}
                      onClick={() => void importResource(detail.resource)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/10 px-2 py-1.5 text-[11px] text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      {busy === `import:${detail.resource.id}` ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                      Importer le fichier local autorisé
                    </button>
                  ) : (
                    <div className="rounded-md border border-slate-800 bg-slate-900/40 px-2 py-1.5 text-[9px] leading-relaxed text-slate-500">
                      Import indisponible : source externe non synchronisée ou licence à vérifier. Aucun téléchargement automatique n'est simulé.
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-800 bg-slate-900/30 p-2">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ajouter à une collection</div>
                    <div className="flex gap-1.5">
                      <select
                        value={collectionTarget}
                        onChange={(event) => setCollectionTarget(event.target.value)}
                        className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-300 outline-none focus:border-sky-500/60"
                      >
                        <option value="">Choisir une collection…</option>
                        {collections.map((collection) => (
                          <option key={collection.id} value={collection.id}>
                            {collection.name} ({collection.itemCount})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!collectionTarget}
                        onClick={() => void addToCollection(detail.resource.id)}
                        className="rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-sky-600 disabled:opacity-40"
                      >
                        Ajouter
                      </button>
                    </div>
                    {!collections.length && <div className="mt-1 text-[9px] text-slate-600">Créez une collection dans le panneau de gauche.</div>}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[10px]">
                    <dt className="text-slate-500">Nature</dt>
                    <dd className="text-right text-slate-300">
                      {detail.kind?.label ?? kindLabels.get(detail.resource.resourceKind) ?? detail.resource.resourceKind}
                    </dd>
                    <dt className="text-slate-500">Source</dt>
                    <dd className="text-right text-slate-300">{detail.resource.sourceName}</dd>
                    <dt className="text-slate-500">Version</dt>
                    <dd className="text-right text-slate-300">{detail.resource.version}</dd>
                    <dt className="text-slate-500">Licence</dt>
                    <dd className="text-right text-slate-300">{detail.resource.license}</dd>
                    <dt className="text-slate-500">Tarif</dt>
                    <dd className="text-right text-slate-300">
                      {detail.resource.pricing === "free" ? "Gratuit" : detail.resource.pricing === "freemium" ? "Freemium" : "Payant"}
                    </dd>
                    <dt className="text-slate-500">Technologies</dt>
                    <dd className="text-right text-slate-300">{detail.resource.technologies.join(", ")}</dd>
                    <dt className="text-slate-500">Plateformes</dt>
                    <dd className="text-right text-slate-300">{detail.resource.platforms.join(", ")}</dd>
                    <dt className="text-slate-500">Styles</dt>
                    <dd className="text-right text-slate-300">{detail.resource.styles.join(", ")}</dd>
                    <dt className="text-slate-500">Couleurs</dt>
                    <dd className="text-right text-slate-300">
                      {detail.resource.colors.map((entry) => colorLabels.get(entry) ?? entry).join(", ")}
                    </dd>
                    <dt className="text-slate-500">Thèmes</dt>
                    <dd className="text-right text-slate-300">{detail.resource.themes.join(", ")}</dd>
                    <dt className="text-slate-500">Responsive</dt>
                    <dd className="text-right text-slate-300">{detail.resource.responsive ? "Oui" : "Non"}</dd>
                    <dt className="text-slate-500">Animations</dt>
                    <dd className="text-right text-slate-300">{detail.resource.animations ? "Oui" : "Non"}</dd>
                    <dt className="text-slate-500">Code</dt>
                    <dd className="text-right text-slate-300">{detail.resource.codeAvailable ? "Disponible" : "Non fourni"}</dd>
                    <dt className="text-slate-500">Clone Studio</dt>
                    <dd className="text-right text-slate-300">{detail.resource.cloneCompatible ? "Compatible" : "Non"}</dd>
                  </dl>

                  {detail.resource.localPath && (
                    <div className="rounded border border-sky-500/30 bg-sky-500/5 px-2 py-1.5 text-[10px] text-sky-200">
                      <div className="mb-0.5 text-[9px] uppercase tracking-wide text-sky-400/70">Fichier local</div>
                      <div className="mono break-all">{detail.resource.localPath}</div>
                    </div>
                  )}

                  {lastImport && (
                    <div className="rounded border border-emerald-500/30 bg-emerald-500/5 px-2 py-1.5 text-[10px] text-emerald-200">
                      <div className="mb-0.5 text-[9px] uppercase tracking-wide text-emerald-400/70">Dernier import local</div>
                      <div className="mono break-all text-[9px]">{lastImport.localPath}</div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-emerald-300/80">
                        <span>SHA-256 {lastImport.fingerprint?.slice(0, 16) ?? "inconnu"}…</span>
                        <span>{lastImport.sizeBytes ?? 0} octets</span>
                        <span>{formatTime(lastImport.createdAt)}</span>
                      </div>
                    </div>
                  )}

                  {detail.resource.features.length > 0 && (
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Points clés</div>
                      <ul className="space-y-1 text-[10px] text-slate-400">
                        {detail.resource.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-1.5">
                            <Check size={10} className="mt-0.5 shrink-0 text-sky-400" /> {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {detail.resource.code && (
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          <Code2 size={11} /> Extrait de code
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyCode(detail.resource)}
                          className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-400 hover:text-sky-200"
                        >
                          Copier
                        </button>
                      </div>
                      <pre className="mono max-h-44 overflow-auto rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-[9px] leading-relaxed text-slate-300">
                        {detail.resource.code}
                      </pre>
                    </div>
                  )}

                  {detail.related.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Références liées</div>
                      <div className="space-y-1">
                        {detail.related.map((related) => (
                          <button
                            key={related.id}
                            type="button"
                            onClick={() => void openDetail(related)}
                            className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-900/30 px-2 py-1.5 text-left hover:border-sky-500/50"
                          >
                            <span className="truncate text-[10px] text-slate-300">{related.name}</span>
                            <span className="shrink-0 text-[9px] text-slate-600">{related.format}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {sourcesOpen && data && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4" onMouseDown={(event) => event.target === event.currentTarget && setSourcesOpen(false)}>
          <div className="flex max-h-[80%] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0d1526] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2">
              <div>
                <div className="text-xs font-semibold text-slate-100">Sources & connecteurs</div>
                <div className="text-[10px] text-slate-500">Les sources connectées sont interrogeables localement ; les autres sont de simples liens externes.</div>
              </div>
              <button type="button" onClick={() => setSourcesOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
                <X size={15} />
              </button>
            </div>
            <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-800 px-3 py-2">
              <button
                type="button"
                onClick={() => setSourceFamily("all")}
                className={`rounded-full border px-2 py-1 text-[10px] ${
                  sourceFamily === "all"
                    ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                    : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                Toutes ({data.connectors.length})
              </button>
              {sourceFamilies.map((family) => (
                <button
                  key={family}
                  type="button"
                  onClick={() => setSourceFamily(family)}
                  className={`rounded-full border px-2 py-1 text-[10px] ${
                    sourceFamily === family
                      ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                      : "border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {SOURCE_FAMILY_LABELS[family] ?? family}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleSources.map((connector) => (
                  <div key={connector.id} className="rounded-lg border border-slate-800 bg-slate-900/30 p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-slate-200">{connector.name}</div>
                        <div className="text-[9px] uppercase tracking-wide text-slate-600">
                          {connector.kind === "internal" ? "Connecteur local" : "Lien externe"}
                          {connector.access ? ` · ${connector.access}` : ""}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] ${
                        connector.status === "connected" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/10 text-amber-300"
                      }`}>
                        {connector.status === "connected" ? "Connectée" : "Non connectée"}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{connector.description}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {Object.entries(connector.capabilities)
                        .filter(([, enabled]) => enabled)
                        .map(([capability]) => (
                          <span key={capability} className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">
                            {capability}
                          </span>
                        ))}
                      <span className="ml-auto text-[9px] text-slate-600">{connector.resourceCount} fiche{connector.resourceCount > 1 ? "s" : ""}</span>
                    </div>
                    {connector.url && (
                      <button
                        type="button"
                        onClick={() => void api?.openExternal(connector.url!)}
                        className="mt-2 flex items-center gap-1 text-[10px] text-sky-300 hover:text-sky-200"
                      >
                        <ExternalLink size={10} /> Ouvrir {connector.url.replace(/^https?:\/\//, "")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center justify-between border-t border-slate-800 px-3 py-2 text-[10px] text-slate-500">
              <span>
                {data.stats.sourcesConnected} sources connectées · {data.stats.sourcesLink} liens externes ·{" "}
                {data.categories.length} catégories · {visibleSources.length} affichées · aucune synchronisation simulée
              </span>
              <button type="button" onClick={() => setSourcesOpen(false)} className="rounded border border-slate-700 px-2 py-1 text-slate-300 hover:border-sky-500/60">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {compareOpen && compareResources.length > 0 && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4" onMouseDown={(event) => event.target === event.currentTarget && setCompareOpen(false)}>
          <div className="flex max-h-[82%] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0d1526] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2">
              <div>
                <div className="text-xs font-semibold text-slate-100">Comparer les références ({compareResources.length})</div>
                <div className="text-[10px] text-slate-500">Comparaison des fiches normalisées ; aucun aperçu synthétique n'est transmis.</div>
              </div>
              <button type="button" onClick={() => setCompareOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
                <X size={15} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              <table className="w-full min-w-[640px] table-fixed border-collapse text-[10px]">
                <thead>
                  <tr>
                    <th className="w-28 border border-slate-800 bg-slate-900/60 p-2 text-left text-slate-500">Critère</th>
                    {compareResources.map((resource) => (
                      <th key={resource.id} className="border border-slate-800 bg-slate-900/60 p-2 text-left align-top">
                        <div className="text-[9px] text-slate-500">{resource.sourceName}</div>
                        <div className="text-[11px] font-semibold text-slate-100">{resource.name}</div>
                        <button
                          type="button"
                          onClick={() => toggleCompare(resource)}
                          className="mt-1 text-[9px] text-slate-500 hover:text-red-300"
                        >
                          Retirer
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Type", (resource: DesignResource) => `${resource.format} · ${resource.subcategory}`],
                      ["Source", (resource: DesignResource) => `${resource.sourceName} (${resource.connectorStatus === "connected" ? "connectée" : "lien externe"})`],
                      ["Description", (resource: DesignResource) => resource.description],
                      ["Technologies", (resource: DesignResource) => resource.technologies.join(", ")],
                      ["Plateformes", (resource: DesignResource) => resource.platforms.join(", ")],
                      ["Styles", (resource: DesignResource) => resource.styles.join(", ")],
                      ["Thèmes", (resource: DesignResource) => resource.themes.join(", ")],
                      ["Licence / tarif", (resource: DesignResource) => `${resource.license} · ${resource.pricing}`],
                      ["Responsive", (resource: DesignResource) => (resource.responsive ? "Oui" : "Non")],
                      ["Animations", (resource: DesignResource) => (resource.animations ? "Oui" : "Non")],
                      ["Code", (resource: DesignResource) => (resource.codeAvailable ? "Disponible" : "Non fourni")],
                      ["Clone Studio", (resource: DesignResource) => (resource.cloneCompatible ? "Compatible" : "Non")],
                      ["Points clés", (resource: DesignResource) => resource.features.join(" ; ")],
                    ] as Array<[string, (resource: DesignResource) => string]>
                  ).map(([label, render]) => (
                    <tr key={label}>
                      <td className="border border-slate-800 bg-slate-900/30 p-2 align-top text-slate-500">{label}</td>
                      {compareResources.map((resource) => (
                        <td key={resource.id} className="border border-slate-800 p-2 align-top leading-relaxed text-slate-300">
                          {render(resource)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex shrink-0 items-center justify-between border-t border-slate-800 px-3 py-2">
              <button type="button" onClick={() => setCompareResources([])} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-400 hover:text-red-300">
                Vider la comparaison
              </button>
              <div className="flex items-center gap-1.5">
                {compareResources.map((resource) => (
                  <button
                    key={resource.id}
                    type="button"
                    onClick={() => togglePicked(resource)}
                    className={`rounded px-2 py-1 text-[10px] ${
                      picked.some((entry) => entry.id === resource.id)
                        ? "bg-sky-600 text-white"
                        : "border border-slate-700 text-slate-300 hover:border-sky-500/60"
                    }`}
                  >
                    {picked.some((entry) => entry.id === resource.id) ? "Choisie" : "Choisir"} · {resource.name.slice(0, 18)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
