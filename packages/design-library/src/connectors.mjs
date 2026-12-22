const CAPABILITY_KEYS = Object.freeze([
  "search",
  "metadata",
  "preview",
  "code",
  "clone",
  "import",
  "download",
  "refresh",
  "license",
  "skillContent",
]);

function normalizeCapabilities(capabilities = {}) {
  const normalized = {};
  for (const key of CAPABILITY_KEYS) normalized[key] = Boolean(capabilities[key]);
  return Object.freeze(normalized);
}

export function normalizeConnector(connector = {}) {
  const id = String(connector.id ?? "").trim();
  const name = String(connector.name ?? "").trim();
  const status = connector.status === "connected" ? "connected" : "link";
  const kind = connector.kind === "internal" ? "internal" : "external";
  return Object.freeze({
    id,
    name,
    kind,
    status,
    url: connector.url ? String(connector.url).trim() : null,
    description: String(connector.description ?? "").trim(),
    family: String(connector.family ?? "autre").trim() || "autre",
    access: String(connector.access ?? "À vérifier").trim() || "À vérifier",
    capabilities: normalizeCapabilities(connector.capabilities),
  });
}

export function validateConnector(connector) {
  const issues = [];
  if (!connector?.id) issues.push("Connecteur sans identifiant");
  if (!connector?.name) issues.push(`Connecteur sans nom: ${connector?.id ?? "?"}`);
  if (!connector?.description) issues.push(`Connecteur sans description: ${connector?.id ?? "?"}`);
  if (connector?.status === "connected" && connector?.kind === "external") {
    issues.push(`Connecteur externe déclaré connecté sans preuve d'exécution: ${connector.id}`);
  }
  if (connector?.status !== "connected" && connector?.status !== "link") {
    issues.push(`Statut de connecteur invalide: ${connector?.id ?? "?"}`);
  }
  if (connector?.kind === "external" && !/^https?:\/\//i.test(connector?.url ?? "")) {
    issues.push(`URL externe invalide pour ${connector?.id ?? "?"}`);
  }
  if (connector?.capabilities) {
    for (const key of CAPABILITY_KEYS) {
      if (typeof connector.capabilities[key] !== "boolean") {
        issues.push(`Capacité ${key} manquante pour ${connector.id}`);
      }
    }
  } else {
    issues.push(`Capacités manquantes pour ${connector?.id ?? "?"}`);
  }
  return issues;
}

export function createConnectorRegistry(initial = []) {
  const entries = new Map();

  function register(connector, { replace = false } = {}) {
    const normalized = normalizeConnector(connector);
    if (!normalized.id) throw new Error("Identifiant de connecteur requis");
    if (!normalized.name) throw new Error(`Nom de connecteur requis: ${normalized.id}`);
    if (normalized.kind === "external" && normalized.status === "connected") {
      throw new Error(`Un connecteur externe ne peut pas être déclaré connecté sans preuve d'exécution: ${normalized.id}`);
    }
    if (entries.has(normalized.id) && !replace) {
      throw new Error(`Connecteur déjà enregistré: ${normalized.id}`);
    }
    const issues = validateConnector(normalized);
    if (issues.length) throw new Error(issues.join(" ; "));
    entries.set(normalized.id, normalized);
    return normalized;
  }

  for (const connector of initial) register(connector);

  return {
    register,
    unregister(id) {
      return entries.delete(String(id ?? ""));
    },
    replace(connector) {
      return register(connector, { replace: true });
    },
    get(id) {
      return entries.get(String(id ?? "")) ?? null;
    },
    has(id) {
      return entries.has(String(id ?? ""));
    },
    list() {
      return [...entries.values()];
    },
    capabilityKeys() {
      return [...CAPABILITY_KEYS];
    },
    validate() {
      const issues = [];
      for (const connector of entries.values()) issues.push(...validateConnector(connector));
      return issues;
    },
  };
}

export { CAPABILITY_KEYS };
