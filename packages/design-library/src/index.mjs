import {
  DESIGN_CATALOG_VERSION,
  DESIGN_CATEGORIES,
  DESIGN_CONNECTORS,
  DESIGN_RESOURCES,
  DESIGN_RESOURCE_KINDS,
} from "./catalog.mjs";
import { createConnectorRegistry, validateConnector } from "./connectors.mjs";

const RESOURCE_TYPES = Object.freeze(["maquette", "template", "composant", "agent-skill"]);
const TYPE_LABELS = Object.freeze({
  maquette: "Maquettes",
  template: "Templates",
  composant: "Composants",
  "agent-skill": "Agent Skills",
});
const COLOR_LABELS = Object.freeze({
  indigo: "Indigo",
  sky: "Bleu ciel",
  emerald: "Émeraude",
  violet: "Violet",
  amber: "Ambre",
  rose: "Rose",
  red: "Rouge",
  slate: "Ardoise / neutre",
  "non-precisee": "Non précisée",
});

function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

function asArray(value) {
  if (value === undefined || value === null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

function facetValues(resources, key, { labels = {}, includeEmpty = false } = {}) {
  const counts = new Map();
  if (includeEmpty) for (const value of Object.keys(labels)) counts.set(value, 0);
  for (const resource of resources) {
    for (const value of asArray(resource[key])) {
      if (!value) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, label: labels[value] ?? value, count }))
    .sort((a, b) => a.label.localeCompare(b.label, "fr"));
}

function buildFacets(resources) {
  return {
    types: RESOURCE_TYPES.map((value) => ({
      value,
      label: TYPE_LABELS[value],
      count: resources.filter((entry) => entry.type === value).length,
    })),
    resourceKinds: DESIGN_RESOURCE_KINDS.map((kind) => ({
      value: kind.id,
      label: kind.label,
      count: resources.filter((entry) => entry.resourceKind === kind.id).length,
    })),
    subcategories: facetValues(resources, "subcategory"),
    formats: facetValues(resources, "format"),
    colors: facetValues(resources, "colors", { labels: COLOR_LABELS }),
    technologies: facetValues(resources, "technologies"),
    platforms: facetValues(resources, "platforms"),
    styles: facetValues(resources, "styles"),
    themes: facetValues(resources, "themes"),
    licenses: facetValues(resources, "license"),
    pricing: [
      { value: "free", label: "Gratuit", count: resources.filter((entry) => entry.pricing === "free").length },
      { value: "freemium", label: "Freemium", count: resources.filter((entry) => entry.pricing === "freemium").length },
      { value: "paid", label: "Payant", count: resources.filter((entry) => entry.pricing === "paid").length },
    ],
    connectorStatus: [
      { value: "connected", label: "Source connectée", count: resources.filter((entry) => entry.connectorStatus === "connected").length },
      { value: "link", label: "Lien externe", count: resources.filter((entry) => entry.connectorStatus === "link").length },
    ],
  };
}

function validateCategories(categories) {
  const issues = [];
  const seen = new Set();
  for (const category of categories) {
    if (!category.id || !category.label) issues.push("Catégorie incomplète");
    if (seen.has(category.id)) issues.push(`Catégorie dupliquée: ${category.id}`);
    seen.add(category.id);
    if (!Array.isArray(category.subcategories) || !category.subcategories.length) {
      issues.push(`Sous-catégories manquantes pour ${category.id}`);
      continue;
    }
    const subcategoryIds = new Set();
    for (const entry of category.subcategories) {
      if (!entry.id || !entry.label) issues.push(`Sous-catégorie incomplète dans ${category.id}`);
      if (subcategoryIds.has(entry.id)) issues.push(`Sous-catégorie dupliquée dans ${category.id}: ${entry.id}`);
      subcategoryIds.add(entry.id);
    }
  }
  return issues;
}

function validateConnectorsList(connectors) {
  const issues = [];
  const seen = new Set();
  for (const connector of connectors) {
    if (seen.has(connector.id)) issues.push(`Connecteur dupliqué: ${connector.id}`);
    seen.add(connector.id);
    issues.push(...validateConnector(connector));
  }
  return issues;
}

export function validateDesignCatalog({
  resources = DESIGN_RESOURCES,
  categories = DESIGN_CATEGORIES,
  connectors = DESIGN_CONNECTORS,
} = {}) {
  const issues = [];
  const categoryIds = new Set(categories.map((entry) => entry.id));
  const connectorIds = new Set(connectors.map((entry) => entry.id));
  const kindIds = new Set(DESIGN_RESOURCE_KINDS.map((entry) => entry.id));
  const seen = new Set();
  issues.push(...validateCategories(categories));
  issues.push(...validateConnectorsList(connectors));

  for (const resource of resources) {
    if (!resource.id) issues.push("Ressource sans identifiant");
    if (seen.has(resource.id)) issues.push(`Identifiant dupliqué: ${resource.id}`);
    seen.add(resource.id);
    if (!categoryIds.has(resource.category)) issues.push(`Catégorie inconnue pour ${resource.id}: ${resource.category}`);
    if (!connectorIds.has(resource.connectorId)) issues.push(`Connecteur inconnu pour ${resource.id}: ${resource.connectorId}`);
    if (!RESOURCE_TYPES.includes(resource.type)) issues.push(`Type de ressource inconnu pour ${resource.id}: ${resource.type}`);
    if (!kindIds.has(resource.resourceKind)) issues.push(`Nature de ressource inconnue pour ${resource.id}: ${resource.resourceKind}`);
    if (!resource.name || !resource.description) issues.push(`Fiche incomplète: ${resource.id}`);
    if (resource.url && !/^https?:\/\//i.test(resource.url)) issues.push(`URL invalide pour ${resource.id}`);
    if (resource.connectorId === "skills" && !resource.localPath) issues.push(`Chemin local manquant pour ${resource.id}`);
    if (resource.importable && !resource.availableLocally) {
      const connector = connectors.find((entry) => entry.id === resource.connectorId);
      if (!connector?.capabilities?.import) issues.push(`Import déclaré sans capacité du connecteur pour ${resource.id}`);
    }
  }
  return issues;
}

export function createDesignLibrary({
  resources = DESIGN_RESOURCES,
  categories = DESIGN_CATEGORIES,
  connectors = DESIGN_CONNECTORS,
  version = DESIGN_CATALOG_VERSION,
} = {}) {
  const categoryById = new Map(categories.map((entry) => [entry.id, entry]));
  const resourceById = new Map(resources.map((entry) => [entry.id, entry]));
  const registry = Array.isArray(connectors) ? createConnectorRegistry(connectors) : connectors;

  function getCategories() {
    return categories.map((category) => {
      const categoryResources = resources.filter((resource) => resource.category === category.id);
      return {
        ...category,
        count: categoryResources.length,
        resourceSubcategories: facetValues(categoryResources, "subcategory"),
      };
    });
  }

  function getConnectors() {
    return registry.list().map((connector) => ({
      ...connector,
      resourceCount: resources.filter((resource) => resource.connectorId === connector.id).length,
    }));
  }

  function getFacets() {
    return buildFacets(resources);
  }

  function matchesList(value, allowed) {
    if (!allowed.length) return true;
    const normalized = asArray(value).map(normalize);
    return allowed.some((item) => normalized.includes(normalize(item)));
  }

  function search(query = {}) {
    const favoriteIds = new Set(asArray(query.favoriteIds));
    const collectionIds = query.collectionIds ? new Set(asArray(query.collectionIds)) : null;
    const text = normalize(query.q ?? query.query ?? "");
    const tokens = text.split(/\s+/).filter(Boolean);
    const wantedCategories = asArray(query.categories ?? query.category).map(normalize);
    const wantedSubcategories = asArray(query.subcategories ?? query.subcategory).map(normalize);
    const wantedTypes = asArray(query.types ?? query.type).map(normalize);
    const wantedKinds = asArray(query.resourceKinds ?? query.kinds ?? query.resourceKind).map(normalize);
    const wantedFormats = asArray(query.formats ?? query.format).map(normalize);
    const wantedColors = asArray(query.colors ?? query.color).map(normalize);
    const wantedTechnologies = asArray(query.technologies ?? query.technology);
    const wantedPlatforms = asArray(query.platforms ?? query.platform);
    const wantedStyles = asArray(query.styles ?? query.style);
    const wantedThemes = asArray(query.themes ?? query.theme);
    const wantedLicenses = asArray(query.licenses ?? query.license);
    const wantedPricing = asArray(query.pricing).map(normalize);
    const wantedConnectorStatuses = asArray(query.connectorStatus ?? query.sourceStatus).map(normalize);
    const connector = getConnectors();
    const connectorById = new Map(connector.map((entry) => [entry.id, entry]));
    const kindLabels = new Map(DESIGN_RESOURCE_KINDS.map((entry) => [entry.id, entry.label]));

    const items = resources.filter((resource) => {
      if (collectionIds && !collectionIds.has(resource.id)) return false;
      if (query.favoritesOnly && !favoriteIds.has(resource.id)) return false;
      if (wantedCategories.length && !wantedCategories.includes(normalize(resource.category))) return false;
      if (wantedSubcategories.length && !wantedSubcategories.includes(normalize(resource.subcategory))) return false;
      if (wantedTypes.length && !wantedTypes.includes(normalize(resource.type))) return false;
      if (wantedKinds.length && !wantedKinds.includes(normalize(resource.resourceKind))) return false;
      if (wantedFormats.length && !wantedFormats.includes(normalize(resource.format))) return false;
      if (!matchesList(resource.colors, wantedColors)) return false;
      if (!matchesList(resource.technologies, wantedTechnologies)) return false;
      if (!matchesList(resource.platforms, wantedPlatforms)) return false;
      if (!matchesList(resource.styles, wantedStyles)) return false;
      if (!matchesList(resource.themes, wantedThemes)) return false;
      if (!matchesList(resource.license, wantedLicenses)) return false;
      if (wantedPricing.length && !wantedPricing.includes(normalize(resource.pricing))) return false;
      if (wantedConnectorStatuses.length && !wantedConnectorStatuses.includes(normalize(resource.connectorStatus))) return false;
      if (query.responsive === true && !resource.responsive) return false;
      if (query.animations === true && !resource.animations) return false;
      if (query.codeAvailable === true && !resource.codeAvailable) return false;
      if (query.cloneCompatible === true && !resource.cloneCompatible) return false;
      if (query.availableLocally === true && !resource.availableLocally) return false;
      if (query.importable === true && !resource.importable) return false;
      if (query.connectorId && resource.connectorId !== query.connectorId) return false;
      if (tokens.length) {
        const haystack = normalize([
          resource.name,
          resource.category,
          categoryById.get(resource.category)?.label,
          resource.subcategory,
          resource.resourceKind,
          kindLabels.get(resource.resourceKind),
          resource.type,
          resource.format,
          resource.sourceName,
          resource.description,
          resource.license,
          resource.tags,
          resource.colors.map((color) => COLOR_LABELS[color] ?? color),
          resource.technologies,
          resource.platforms,
          resource.styles,
          resource.themes,
          resource.features,
        ].flat().join(" "));
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    }).map((resource) => ({ ...resource, favorite: favoriteIds.has(resource.id) }));

    if (query.sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    if (query.sort === "source") items.sort((a, b) => a.sourceName.localeCompare(b.sourceName, "fr") || a.name.localeCompare(b.name, "fr"));
    if (query.sort === "favorites") items.sort((a, b) => Number(b.favorite) - Number(a.favorite));

    return {
      items,
      matched: items.length,
      total: resources.length,
      query: { q: query.q ?? query.query ?? "", ...query },
      categories: getCategories(),
      connectors: connector,
      facets: getFacets(),
      stats: {
        resources: resources.length,
        maquettes: resources.filter((entry) => entry.type === "maquette").length,
        templates: resources.filter((entry) => entry.type === "template").length,
        composants: resources.filter((entry) => entry.type === "composant").length,
        skills: resources.filter((entry) => entry.type === "agent-skill").length,
        applications: resources.filter((entry) => entry.resourceKind === "application-complete").length,
        sourcesConnected: connector.filter((entry) => entry.status === "connected").length,
        sourcesLink: connector.filter((entry) => entry.status === "link").length,
      },
    };
  }

  function get(id, { favoriteIds = [] } = {}) {
    const resource = resourceById.get(id);
    if (!resource) return null;
    const favorites = new Set(asArray(favoriteIds));
    const connector = getConnectors().find((entry) => entry.id === resource.connectorId) ?? null;
    const related = resources
      .filter((entry) => entry.id !== id)
      .map((entry) => {
        let score = 0;
        if (entry.category === resource.category) score += 4;
        if (entry.resourceKind === resource.resourceKind) score += 3;
        if (entry.type === resource.type) score += 2;
        score += entry.tags.filter((tag) => resource.tags.includes(tag)).length * 2;
        score += entry.technologies.filter((tech) => resource.technologies.includes(tech)).length;
        return { entry, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ entry }) => ({ ...entry, favorite: favorites.has(entry.id) }));
    return {
      resource: { ...resource, favorite: favorites.has(resource.id) },
      connector,
      related,
      kind: DESIGN_RESOURCE_KINDS.find((entry) => entry.id === resource.resourceKind) ?? null,
    };
  }

  function buildPrompt(selected, { instruction = "" } = {}) {
    const list = asArray(selected)
      .map((entry) => (typeof entry === "string" ? resourceById.get(entry) : entry))
      .filter(Boolean);
    if (!list.length) return "";
    const kindLabels = new Map(DESIGN_RESOURCE_KINDS.map((entry) => [entry.id, entry.label]));
    const connectorById = new Map(getConnectors().map((entry) => [entry.id, entry]));
    const lines = [
      "## Références Design Library sélectionnées",
      "Utilise ces fiches comme références de direction visuelle et fonctionnelle. Aucun aperçu synthétique ni image générée n'est fourni : seuls les métadonnées, les liens sources et les extraits de code réels ci-dessous sont transmis. Ouvre les liens externes pour consulter les sources réelles et respecte leurs licences.",
      "",
    ];
    list.forEach((resource, index) => {
      const connector = connectorById.get(resource.connectorId);
      lines.push(`### ${index + 1}. ${resource.name}`);
      lines.push(`- ID: ${resource.id}`);
      lines.push(`- Nature: ${kindLabels.get(resource.resourceKind) ?? resource.resourceKind} · Type: ${resource.format} (${resource.type}) — ${resource.subcategory}`);
      lines.push(`- Source: ${resource.sourceName} (${connector?.status === "connected" ? "connectée" : "lien externe, non synchronisé"})`);
      if (resource.url) lines.push(`- URL source: ${resource.url}`);
      if (resource.localPath) lines.push(`- Fichier local: ${resource.localPath}`);
      lines.push(`- Description: ${resource.description}`);
      lines.push(`- Technologies: ${resource.technologies.join(", ") || "non précisées"}`);
      lines.push(`- Plateformes: ${resource.platforms.join(", ") || "non précisées"}`);
      lines.push(`- Styles: ${resource.styles.join(", ") || "non précisés"}`);
      lines.push(`- Couleurs: ${resource.colors.map((color) => COLOR_LABELS[color] ?? color).join(", ") || "non précisées"}`);
      lines.push(`- Thèmes: ${resource.themes.join(", ") || "non précisés"}`);
      lines.push(`- Licence: ${resource.license} — ${resource.pricing}`);
      lines.push(`- Version: ${resource.version}`);
      lines.push(`- Responsive: ${resource.responsive ? "oui" : "non"} · Animations: ${resource.animations ? "oui" : "non"} · Code disponible: ${resource.codeAvailable ? "oui" : "non"}`);
      lines.push(`- Clone Studio: ${resource.cloneCompatible ? "compatible" : "non compatible"}`);
      if (resource.features?.length) lines.push(`- Points clés: ${resource.features.join(" ; ")}`);
      if (resource.code) {
        lines.push("- Extrait de code fourni:");
        lines.push("```");
        lines.push(resource.code.slice(0, 4000));
        lines.push("```");
      }
      lines.push("");
    });
    lines.push("## Demande");
    lines.push(
      instruction.trim() ||
        "Conçois ou adapte l'interface demandée en t'inspirant des références ci-dessus, sans copier un site tiers sans autorisation. Explique brièvement les choix de direction visuelle et vérifie le rendu responsive et l'accessibilité.",
    );
    return lines.join("\n");
  }

  return {
    version,
    resources,
    resourceKinds: DESIGN_RESOURCE_KINDS,
    get categories() {
      return getCategories();
    },
    get connectors() {
      return getConnectors();
    },
    get facets() {
      return getFacets();
    },
    registerConnector(connector, options) {
      const registered = registry.register(connector, options);
      return { ...registered, resourceCount: resources.filter((resource) => resource.connectorId === registered.id).length };
    },
    search,
    get,
    buildPrompt,
    validate: () => validateDesignCatalog({ resources, categories, connectors: registry.list() }),
  };
}

export { DESIGN_CATALOG_VERSION, DESIGN_CATEGORIES, DESIGN_CONNECTORS, DESIGN_RESOURCES, DESIGN_RESOURCE_KINDS };
export { CAPABILITY_KEYS, createConnectorRegistry, normalizeConnector, validateConnector } from "./connectors.mjs";
export { fingerprintFile, importLocalDesignResource } from "./imports.mjs";
export default createDesignLibrary;
