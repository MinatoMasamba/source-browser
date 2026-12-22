import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildManifest } from "../../skills/src/manifest.mjs";
import { createSelectQuery, selectSkills } from "../../skills/src/select.mjs";
import { mapElementToSources, detectFramework, listProjectFiles } from "../../source-mapper/src/index.mjs";
import { createDesignLibrary } from "../../design-library/src/index.mjs";
import { createWidgetRegistry } from "../../widget-factory/src/registry.mjs";
import { SOURCE_BROWSER_CAPABILITIES } from "../../core/src/index.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BUNDLED_REPO_ROOT = path.resolve(HERE, "..", "..", "..");

function exec(file, args, { cwd, timeout = 15000, maxBuffer = 4 * 1024 * 1024 } = {}) {
  return new Promise((resolve) => {
    execFile(file, args, { cwd, timeout, maxBuffer }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        code: error?.code ?? 0,
        stdout: String(stdout ?? ""),
        stderr: String(stderr ?? ""),
        error: error ? String(error.message) : null,
      });
    });
  });
}

function truncate(text, max = 20000) {
  const value = String(text ?? "");
  return value.length > max ? `${value.slice(0, max)}\n… (tronqué)` : value;
}

export function resolveSkillsDir(projectRoot) {
  const projectSkills = projectRoot ? path.join(projectRoot, ".agents", "skills") : null;
  if (projectSkills && fs.existsSync(projectSkills)) return projectSkills;
  return path.join(BUNDLED_REPO_ROOT, ".agents", "skills");
}

export function loadCatalog(projectRoot) {
  const skillsDir = resolveSkillsDir(projectRoot);
  return { skillsDir, manifest: buildManifest(skillsDir, { repoRoot: BUNDLED_REPO_ROOT }) };
}

function requireBridge(bridge) {
  if (!bridge) throw new Error("Bridge Source Browser indisponible");
  return bridge;
}

function compactProbableSource(mapping, { maxCandidates = 4, maxExcerpt = 700 } = {}) {
  if (!mapping || typeof mapping !== "object") return mapping;
  return {
    ...mapping,
    candidates: Array.isArray(mapping.candidates)
      ? mapping.candidates.slice(0, maxCandidates).map((candidate) => ({
          ...candidate,
          excerpt: typeof candidate.excerpt === "string" && candidate.excerpt.length > maxExcerpt
            ? `${candidate.excerpt.slice(0, maxExcerpt)}…`
            : candidate.excerpt,
          reasons: Array.isArray(candidate.reasons) ? candidate.reasons.slice(0, 6) : candidate.reasons,
        }))
      : mapping.candidates,
  };
}

function compactElement(element, fallbackPath = null) {
  const copy = { ...element };
  const screenshotPath = element.screenshotPath ?? fallbackPath ?? null;
  const hadInlineScreenshot = Boolean(element.screenshot);
  delete copy.screenshot;
  copy.screenshotPath = screenshotPath;
  copy.hasScreenshot = Boolean(hadInlineScreenshot || screenshotPath);
  if (copy.probableSource) copy.probableSource = compactProbableSource(copy.probableSource);
  return { copy, hadInlineScreenshot };
}

function compactSelection(selection) {
  if (!selection) return null;
  const copy = { ...selection };
  const contextSource = selection.context && typeof selection.context === "object" ? selection.context : null;
  let screenshotPath = selection.screenshotPath ?? contextSource?.screenshotPath ?? null;
  if (!screenshotPath && Array.isArray(selection.elements)) {
    const primaryElement = selection.elements.find((element) => element && typeof element === "object" && (
      !contextSource || element === contextSource || (element.selector && element.selector === contextSource.selector)
    ));
    screenshotPath = primaryElement?.screenshotPath ?? null;
  }
  let hadInlineScreenshot = Boolean(selection.screenshot || contextSource?.screenshot);
  delete copy.screenshot;
  if (contextSource) {
    const compacted = compactElement({ ...contextSource, screenshotPath: contextSource.screenshotPath ?? screenshotPath }, screenshotPath);
    hadInlineScreenshot ||= compacted.hadInlineScreenshot;
    copy.context = compacted.copy;
  }
  if (Array.isArray(selection.elements)) {
    let primaryAssigned = false;
    copy.elements = selection.elements.map((element) => {
      if (!element || typeof element !== "object") return element;
      const isPrimary = !primaryAssigned && Boolean(
        contextSource && (element === contextSource || (element.selector && element.selector === contextSource.selector)),
      );
      if (isPrimary) primaryAssigned = true;
      const fallback = isPrimary ? screenshotPath : null;
      const compacted = compactElement(isPrimary ? { ...element, screenshotPath: element.screenshotPath ?? fallback } : element, fallback);
      hadInlineScreenshot ||= compacted.hadInlineScreenshot;
      return compacted.copy;
    });
  }
  if (copy.probableSource) copy.probableSource = compactProbableSource(copy.probableSource);
  if (screenshotPath) copy.screenshotPath = screenshotPath;
  copy.hasScreenshot = Boolean(hadInlineScreenshot || screenshotPath);
  if (hadInlineScreenshot) copy.screenshotOmitted = true;
  return copy;
}

export function createTools({ bridge, defaultProjectRoot = process.env.SOURCE_BROWSER_PROJECT_ROOT || process.cwd() } = {}) {
  const designLibrary = createDesignLibrary();
  const widgetRegistry = createWidgetRegistry();
  const designSearchQuery = (args = {}) => ({
    q: args.q ?? args.query ?? "",
    categories: args.categories,
    subcategories: args.subcategories ?? args.subcategory,
    type: args.type,
    types: args.types,
    resourceKinds: args.resource_kinds ?? args.resourceKinds,
    formats: args.formats,
    colors: args.colors,
    technologies: args.technologies,
    platforms: args.platforms,
    styles: args.styles,
    themes: args.themes,
    licenses: args.licenses,
    pricing: args.pricing,
    responsive: args.responsive,
    animations: args.animations,
    codeAvailable: args.code_available ?? args.codeAvailable,
    cloneCompatible: args.clone_compatible ?? args.cloneCompatible,
    availableLocally: args.available_locally ?? args.availableLocally,
    importable: args.importable,
    connectorStatus: args.connector_status ?? args.connectorStatus,
    connectorId: args.connector_id ?? args.connectorId,
    favoritesOnly: args.favorites_only ?? args.favoritesOnly,
    collectionId: args.collection_id ?? args.collectionId,
    sort: args.sort,
  });
  const localSourcesPayload = () => ({
    version: designLibrary.version,
    categories: designLibrary.categories,
    connectors: designLibrary.connectors,
    facets: designLibrary.facets,
    resourceKinds: designLibrary.resourceKinds,
    validate: designLibrary.validate(),
  });
  const tools = {
    design_search: {
      description: "Recherche dans la Source Design Library : maquettes, templates, composants, applications, animations et Agent Skills avec catégories, sous-catégories, nature, technologies, couleurs, licences et collections.",
      inputSchema: {
        type: "object",
        properties: {
          q: { type: "string", description: "Recherche texte (nom, usage, tags, technologie)" },
          categories: { type: "array", items: { type: "string" } },
          subcategories: { type: "array", items: { type: "string" } },
          types: { type: "array", items: { type: "string", enum: ["maquette", "template", "composant", "agent-skill"] } },
          resource_kinds: {
            type: "array",
            items: {
              type: "string",
              enum: [
                "maquette-graphique",
                "template-code",
                "application-complete",
                "composant",
                "animation",
                "ressource-graphique",
                "bibliotheque-technique",
                "agent-skill",
              ],
            },
          },
          formats: { type: "array", items: { type: "string" } },
          colors: { type: "array", items: { type: "string" } },
          technologies: { type: "array", items: { type: "string" } },
          platforms: { type: "array", items: { type: "string" } },
          styles: { type: "array", items: { type: "string" } },
          themes: { type: "array", items: { type: "string" } },
          licenses: { type: "array", items: { type: "string" } },
          pricing: { type: "array", items: { type: "string", enum: ["free", "freemium", "paid"] } },
          responsive: { type: "boolean" },
          animations: { type: "boolean" },
          code_available: { type: "boolean" },
          clone_compatible: { type: "boolean" },
          available_locally: { type: "boolean" },
          importable: { type: "boolean" },
          connector_status: { type: "array", items: { type: "string", enum: ["connected", "link"] } },
          connector_id: { type: "string" },
          favorites_only: { type: "boolean" },
          collection_id: { type: "number" },
          sort: { type: "string", enum: ["name", "source", "favorites"] },
        },
      },
      async handler(args = {}) {
        const query = designSearchQuery(args);
        if (bridge) {
          try {
            return await bridge.request("design.search", query, 10000);
          } catch (error) {
            if (query.favoritesOnly || query.collectionId !== undefined) throw error;
          }
        }
        return { ...designLibrary.search(query), offline: true, note: "Application desktop fermée : favoris et collections indisponibles." };
      },
    },
    design_get: {
      description: "Retourne la fiche complète d'une ressource Design Library (métadonnées, source, lien ou code disponible, ressources liées, sans aperçu synthétique).",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
      async handler(args = {}) {
        if (bridge) {
          try {
            return await bridge.request("design.get", { id: args.id, record: true }, 10000);
          } catch (error) {
            if (!designLibrary.get(args.id)) throw error;
          }
        }
        const detail = designLibrary.get(args.id);
        if (!detail) throw new Error(`Ressource Design Library introuvable: ${args.id}`);
        return { ...detail, favoriteIds: [], offline: true };
      },
    },
    design_sources: {
      description: "Liste la taxonomie complète, les sources connectées ou simples liens externes, les types de ressources, les facettes de filtrage et la validation du catalogue.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        if (bridge) {
          try {
            return await bridge.request("design.sources", {}, 8000);
          } catch {
            // fallback local
          }
        }
        return { ...localSourcesPayload(), offline: true };
      },
    },
    design_import: {
      description: "Importe un fichier local autorisé d'une ressource Design Library (Agent Skill local) vers le stockage de l'application avec empreinte SHA-256 et provenance. Refuse les sources externes non autorisées.",
      inputSchema: {
        type: "object",
        properties: { resource_id: { type: "string" } },
        required: ["resource_id"],
      },
      async handler(args = {}) {
        const detail = designLibrary.get(args.resource_id);
        if (!detail) throw new Error(`Ressource Design Library introuvable: ${args.resource_id}`);
        if (!detail.resource.importable) {
          throw new Error(`Import non autorisé pour ${args.resource_id} : source externe ou licence à vérifier`);
        }
        return requireBridge(bridge).request("design.import", { resourceId: args.resource_id }, 15000);
      },
    },
    design_prompt: {
      description: "Construit un bloc de prompt complet à partir des fiches Design Library choisies (maquettes, templates, composants ou Agent Skills), avec provenance, licence et consignes.",
      inputSchema: {
        type: "object",
        properties: {
          resource_ids: { type: "array", items: { type: "string" } },
          instruction: { type: "string" },
        },
        required: ["resource_ids"],
      },
      async handler(args = {}) {
        const ids = Array.isArray(args.resource_ids) ? args.resource_ids : [];
        if (!ids.length) throw new Error("Sélectionnez au moins une ressource");
        const resources = ids.map((id) => designLibrary.get(id)?.resource).filter(Boolean);
        if (!resources.length) throw new Error("Aucune ressource Design Library valide");
        const prompt = designLibrary.buildPrompt(resources, { instruction: args.instruction ?? "" });
        if (bridge) {
          try {
            await bridge.request("design.prompt", { resourceIds: resources.map((entry) => entry.id), instruction: args.instruction ?? "" }, 8000);
          } catch {
            // l'historique est best-effort
          }
        }
        return { prompt, ids: resources.map((entry) => entry.id), count: resources.length };
      },
    },
    design_favorite: {
      description: "Ajoute ou retire une ressource des favoris Design Library dans l'application Source Browser.",
      inputSchema: {
        type: "object",
        properties: { resource_id: { type: "string" } },
        required: ["resource_id"],
      },
      async handler(args = {}) {
        if (!designLibrary.get(args.resource_id)) throw new Error(`Ressource Design Library introuvable: ${args.resource_id}`);
        return requireBridge(bridge).request("design.favorite", { resourceId: args.resource_id }, 8000);
      },
    },
    design_collections: {
      description: "Liste les collections Design Library, ou crée/ajoute/retire une ressource selon action=create|add|remove.",
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["list", "create", "add", "remove"] },
          collection_id: { type: "number" },
          resource_id: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
        },
      },
      async handler(args = {}) {
        const action = args.action ?? "list";
        if (action === "list") return requireBridge(bridge).request("design.collections", {}, 8000);
        if (action === "create") return requireBridge(bridge).request("design.collection.create", { name: args.name, description: args.description }, 8000);
        if (action === "add") {
          if (!designLibrary.get(args.resource_id)) throw new Error(`Ressource Design Library introuvable: ${args.resource_id}`);
          return requireBridge(bridge).request("design.collection.add", { collectionId: args.collection_id, resourceId: args.resource_id }, 8000);
        }
        if (action === "remove") return requireBridge(bridge).request("design.collection.remove", { collectionId: args.collection_id, resourceId: args.resource_id }, 8000);
        throw new Error(`Action Design Library inconnue: ${action}`);
      },
    },
    design_history: {
      description: "Retourne l'historique local Design Library (consultations, favoris, collections, prompts et imports).",
      inputSchema: { type: "object", properties: { limit: { type: "number" } } },
      async handler(args = {}) {
        return requireBridge(bridge).request("design.history", { limit: args.limit ?? 30 }, 8000);
      },
    },
    widget_list_definitions: {
      description: "Liste le registre Widget Factory : familles, types de widgets (43), schémas de propriétés, variantes, emplacements, événements et actions par défaut, avec validation du registre.",
      inputSchema: { type: "object", properties: { family: { type: "string", description: "Filtrer par famille (actions, input, collections, structure, navigation, forms, feedback)" } } },
      async handler(args = {}) {
        const family = args.family ? String(args.family) : null;
        const definitions = widgetRegistry.list().filter((entry) => !family || entry.family === family);
        return {
          version: "1.0.0",
          families: widgetRegistry.familiesWithCounts(),
          count: definitions.length,
          definitions,
          validation: widgetRegistry.validate(),
        };
      },
    },
    widget_list_instances: {
      description: "Retourne l'état Widget Factory de l'application ouverte : modèles versionnés, instances (y compris arbre d'enfants), préréglages d'effets, placements et historique. Utilise bridge requis.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("widget.bootstrap", {}, 10000);
      },
    },
    widget_discover_actions: {
      description: "Découvre les actions réellement présentes dans le projet (fonctions JS/TS, formulaires/routes Django, méthodes Flutter) sans inventer d'API ni simuler de succès.",
      inputSchema: { type: "object", properties: { project_root: { type: "string" } } },
      async handler(args = {}) {
        if (bridge) {
          try {
            return await bridge.request("widget.actions", {}, 10000);
          } catch {
            // fallback offline
          }
        }
        const { discoverProjectActions } = await import("../../widget-factory/src/actions.mjs");
        return discoverProjectActions(args.project_root || defaultProjectRoot);
      },
    },
    widget_create_from_description: {
      description: "Crée un modèle et une instance de widget à partir d'une description en langage naturel (bouton, checklist, formulaire, en-tête, onglets, modale, badge, carte, alerte, progression…). Les actions métier sans API restent « À connecter ».",
      inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
      async handler(args = {}) {
        const text = String(args.text ?? "").trim();
        if (!text) throw new Error("Description du widget requise");
        return requireBridge(bridge).request("widget.describe", { text }, 15000);
      },
    },
    widget_update_instance: {
      description: "Met à jour une instance de widget : propriétés (sans secrets ni données réelles de formulaire), nom, variante, ou met à jour le modèle partagé (mode=instance|variant|model).",
      inputSchema: {
        type: "object",
        properties: {
          instance_id: { type: "string" },
          mode: { type: "string", enum: ["instance", "variant", "model"] },
          variant_name: { type: "string" },
          patch: { type: "object" },
        },
        required: ["instance_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.updateInstance", {
          instanceId: args.instance_id,
          patch: args.patch ?? {},
          mode: args.mode ?? "instance",
          variantName: args.variant_name ?? null,
        }, 10000);
      },
    },
    widget_apply_instruction: {
      description: "Applique une instruction en langage naturel à une instance existante (« plus compact », couleur, arrondi, texte, variante, mise à jour du modèle, effet). Conserve identifiant, contenu et actions sauf demande explicite.",
      inputSchema: {
        type: "object",
        properties: { instance_id: { type: "string" }, text: { type: "string" } },
        required: ["instance_id", "text"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.instruction", { instanceId: args.instance_id, text: String(args.text ?? "") }, 10000);
      },
    },
    widget_apply_effect: {
      description: "Applique un effet configurable (déclencheur hover/focus/press/load, propriété, intensité, durée, délai, courbe, répétition, retour initial) séparément des événements et actions.",
      inputSchema: {
        type: "object",
        properties: { instance_id: { type: "string" }, effect: { type: "object" }, preset_id: { type: "string" } },
        required: ["instance_id", "effect"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.applyEffect", { instanceId: args.instance_id, effect: args.effect, presetId: args.preset_id ?? null }, 10000);
      },
    },
    widget_remove_effect: {
      description: "Retire un effet d'une instance sans modifier son contenu ni son action.",
      inputSchema: {
        type: "object",
        properties: { instance_id: { type: "string" }, effect_id: { type: "string" } },
        required: ["instance_id", "effect_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.removeEffect", { instanceId: args.instance_id, effectId: args.effect_id }, 10000);
      },
    },
    widget_save_preset: {
      description: "Enregistre un effet comme préréglage réutilisable dans Widget Factory.",
      inputSchema: {
        type: "object",
        properties: { name: { type: "string" }, effect: { type: "object" } },
        required: ["name", "effect"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.savePreset", { name: args.name, effect: args.effect }, 10000);
      },
    },
    widget_generate_code: {
      description: "Génère le code d'un widget pour html, react, tailwind ou flutter, avec fichiers (HTML/CSS/JS ou composant) et avertissements sur les propriétés sans équivalent. Aucune écriture source.",
      inputSchema: {
        type: "object",
        properties: {
          instance_id: { type: "string" },
          target: { type: "string", enum: ["html", "react", "tailwind", "flutter"] },
          options: { type: "object" },
        },
        required: ["instance_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.code", { instanceId: args.instance_id, target: args.target ?? "html", options: args.options ?? {} }, 15000);
      },
    },
    widget_list_placements: {
      description: "Liste les placements de widgets : statut, cible, portée, source résolue, empreinte, insertion et vérification de présence.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("widget.placements", {}, 10000);
      },
    },
    widget_preview_placement: {
      description: "Prévisualise le placement d'un widget dans la page active sans écriture source. Filtre les positions selon la cible, gère les cibles répétées (portée single/all, clé stable) et les cibles input non conteneurs. Utilise la sélection active si selection est omis.",
      inputSchema: {
        type: "object",
        properties: {
          instance_id: { type: "string" },
          selection: { type: "object", description: "Sélection optionnelle (sinon dernière sélection active)" },
          position: { type: "string", enum: ["before", "after", "inside-start", "inside-end"] },
          scope: { type: "string", enum: ["single", "all"] },
          framework: { type: "string" },
        },
        required: ["instance_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.placement.preview", {
          instanceId: args.instance_id,
          selection: args.selection ?? null,
          position: args.position ?? "after",
          scope: args.scope ?? null,
          framework: args.framework ?? "static",
        }, 15000);
      },
    },
    widget_commit_placement: {
      description: "Intègre durablement un placement prévisualisé dans la source HTML/template (marqueurs + empreinte), recharge l'interface et vérifie la présence du widget. Refuse les cibles ambiguës, non résolues ou non HTML.",
      inputSchema: {
        type: "object",
        properties: { placement_id: { type: "string" } },
        required: ["placement_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.placement.commit", { placementId: args.placement_id }, 30000);
      },
    },
    widget_undo_placement: {
      description: "Annule un placement intégré sans supprimer le modèle ni les autres modifications, en vérifiant l'empreinte du bloc inséré.",
      inputSchema: {
        type: "object",
        properties: { placement_id: { type: "string" } },
        required: ["placement_id"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("widget.placement.undo", { placementId: args.placement_id }, 30000);
      },
    },
    skills_list: {
      description: "Liste les compétences génériques installées et leurs métadonnées (tags, déclencheurs, modes, agents).",
      inputSchema: { type: "object", properties: { project_root: { type: "string", description: "Racine du projet cible" } } },
      async handler(args = {}) {
        const projectRoot = args.project_root || defaultProjectRoot;
        const { manifest, skillsDir } = loadCatalog(projectRoot);
        return {
          skillsDir,
          count: manifest.count,
          skills: manifest.skills.map((skill) => ({
            id: skill.id,
            name: skill.name,
            category: skill.category,
            version: skill.version,
            description: skill.description,
            tags: skill.tags,
            triggers: skill.triggers,
            modes: skill.modes,
            agents: skill.agents,
            path: skill.path,
          })),
        };
      },
    },
    skills_select: {
      description: "Sélectionne automatiquement les compétences pertinentes selon la tâche, le mode, le framework et l'agent. Retourne aussi la commande/les fichiers à charger.",
      inputSchema: {
        type: "object",
        properties: {
          task: { type: "string", description: "Instruction utilisateur ou description de la tâche" },
          mode: { type: "string", description: "Mode Source Browser: inspect, edit, ai-edit, design, test, debug, compare, flutter" },
          framework: { type: "string", description: "framework: django, react, flutter, static" },
          agent: { type: "string", description: "sa-agent, opencode, claude-code, codex, gemini, deepseek, generic" },
          files: { type: "array", items: { type: "string" } },
          selection: { type: "boolean", description: "Un élément est-il sélectionné dans le navigateur" },
          has_diff: { type: "boolean", description: "Des modifications Git sont-elles en cours" },
          limit: { type: "number" },
          project_root: { type: "string" },
        },
        required: ["task"],
      },
      async handler(args = {}) {
        const projectRoot = args.project_root || defaultProjectRoot;
        const { manifest } = loadCatalog(projectRoot);
        const query = createSelectQuery({
          task: args.task,
          mode: args.mode,
          framework: args.framework,
          agent: args.agent,
          files: args.files,
          selection: args.selection,
          hasDiff: args.has_diff,
        });
        const result = selectSkills(manifest, query, { limit: args.limit ?? 5 });
        const selected = result.selected.map((entry) => {
          const skill = manifest.skills.find((item) => item.id === entry.skill);
          return {
            ...entry,
            absolutePath: skill ? path.join(loadCatalog(projectRoot).skillsDir, skill.id, "SKILL.md") : null,
            files: skill?.files.map((file) => file.path) ?? [],
          };
        });
        return { ...result, selected };
      },
    },
    skills_load: {
      description: "Charge le contenu complet (SKILL.md) d'une compétence par son identifiant.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" }, project_root: { type: "string" } },
        required: ["id"],
      },
      async handler(args = {}) {
        const projectRoot = args.project_root || defaultProjectRoot;
        const { skillsDir, manifest } = loadCatalog(projectRoot);
        const skill = manifest.skills.find((entry) => entry.id === args.id);
        if (!skill) throw new Error(`Compétence introuvable: ${args.id}`);
        const file = path.join(skillsDir, skill.id, "SKILL.md");
        return { id: skill.id, path: file, content: fs.readFileSync(file, "utf8") };
      },
    },
    capabilities_list: {
      description: "Liste toutes les capacités de Source Browser (navigateur, inspecteur, workspace, compétences) et les outils MCP disponibles.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return {
          server: "source-browser",
          tools: Object.keys(tools).sort(),
          capabilities: SOURCE_BROWSER_CAPABILITIES,
          notes: {
            browser: "Les outils browser_* pilotent l'onglet actif (ou la cible Clone Studio active).",
            screenshots: "inspect_get_selection retourne screenshotPath (PNG sur disque) ; browser_screenshot capture le viewport actif.",
            workspace: "Pour lire/modifier les fichiers, exécuter des commandes et chercher dans le code, utilise les outils natifs de l'agent dans projectRoot ; les outils MCP couvrent navigateur, inspecteur, projet, git/tests et compétences.",
          },
        };
      },
    },
    browser_state: {
      description: "Retourne URL, titre, chargement, navigation arrière/avant, onglet actif et état de la fenêtre Source Browser.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.getState", {});
      },
    },
    browser_navigate: {
      description: "Navigue l'onglet actif de Source Browser vers une URL (http, https, file ou about).",
      inputSchema: {
        type: "object",
        properties: { url: { type: "string", description: "URL cible absolue ou nom d'hôte" } },
        required: ["url"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.navigate", { url: args.url }, 20000);
      },
    },
    browser_go_back: {
      description: "Revient à la page précédente de l'onglet actif.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.back", {});
      },
    },
    browser_go_forward: {
      description: "Avance à la page suivante de l'onglet actif.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.forward", {});
      },
    },
    browser_reload: {
      description: "Recharge complètement l'onglet actif de Source Browser.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.reload", {});
      },
    },
    browser_set_viewport: {
      description: "Définit une taille de viewport responsive (desktop 1440×900, tablet 768×1024, mobile 390×844, mobileSmall 360×740) pour tester débordements et adaptation dans le navigateur actif.",
      inputSchema: {
        type: "object",
        properties: {
          preset: { type: "string", enum: ["desktop", "tablet", "mobile", "mobileSmall"] },
          width: { type: "number" },
          height: { type: "number" },
        },
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.setViewport", {
          preset: args.preset ?? null,
          width: args.width,
          height: args.height,
        });
      },
    },
    browser_soft_refresh: {
      description: "Actualise partiellement le DOM et les CSS de l'onglet actif sans rechargement complet ni perte d'état.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.softRefresh", {});
      },
    },
    browser_screenshot: {
      description: "Capture le viewport de l'onglet actif dans un fichier PNG et retourne son chemin, ses dimensions et son URL.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("browser.screenshot", {}, 15000);
      },
    },
    browser_evaluate: {
      description: "Exécute une expression JavaScript dans la page active et retourne sa valeur sérialisable (ou une erreur).",
      inputSchema: {
        type: "object",
        properties: { expression: { type: "string", description: "Expression ou bloc JS avec return (ex: document.title)" } },
        required: ["expression"],
      },
      async handler(args = {}) {
        if (!args.expression || !String(args.expression).trim()) throw new Error("Expression JavaScript requise");
        return requireBridge(bridge).request("browser.evaluate", { expression: args.expression }, 20000);
      },
    },
    browser_get_dom: {
      description: "Extrait le HTML ou le texte d'un élément de la page active (sélecteur CSS, body par défaut).",
      inputSchema: {
        type: "object",
        properties: {
          selector: { type: "string", description: "Sélecteur CSS (body par défaut)" },
          mode: { type: "string", description: "html ou text" },
          maxLength: { type: "number", description: "Longueur maximale retournée (défaut 20000, max 100000)" },
        },
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.getDom", {
          selector: args.selector ?? "body",
          mode: args.mode ?? "html",
          maxLength: args.maxLength ?? 20000,
        }, 15000);
      },
    },
    browser_click: {
      description: "Clique un élément de la page active identifié par un sélecteur CSS.",
      inputSchema: {
        type: "object",
        properties: {
          selector: { type: "string" },
          index: { type: "number", description: "Index parmi les éléments correspondants (défaut 0)" },
        },
        required: ["selector"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.click", { selector: args.selector, index: args.index ?? 0 }, 15000);
      },
    },
    browser_type: {
      description: "Saisit du texte dans un champ de la page active (input, textarea, contenteditable), avec soumission optionnelle.",
      inputSchema: {
        type: "object",
        properties: {
          selector: { type: "string" },
          text: { type: "string" },
          submit: { type: "boolean", description: "Soumet le formulaire ou envoie Entrée après la saisie" },
        },
        required: ["selector", "text"],
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.type", {
          selector: args.selector,
          text: args.text ?? "",
          submit: Boolean(args.submit),
        }, 15000);
      },
    },
    browser_console: {
      description: "Retourne les derniers messages de la console de la page active (erreurs, avertissements, logs).",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Nombre de messages (défaut 50, max 300)" },
          level: { type: "string", description: "Filtrer par niveau (error, warning, info, log)" },
          clear: { type: "boolean", description: "Vider le tampon après lecture" },
        },
      },
      async handler(args = {}) {
        return requireBridge(bridge).request("browser.console", {
          limit: args.limit ?? 50,
          level: args.level,
          clear: Boolean(args.clear),
        });
      },
    },
    inspect_get_selection: {
      description: "Retourne le ou les éléments actuellement sélectionnés dans Source Browser (HTML, CSS calculé, dimensions, parent, capture) dans `context` (principal) et `elements` (tous).",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        if (bridge) {
          try {
            const selection = await bridge.request("inspect.getSelection", {});
            if (selection) return compactSelection(selection);
          } catch (error) {
            if (bridge.latestSelection) return { ...compactSelection(bridge.latestSelection), stale: true, note: error.message };
            throw error;
          }
        }
        if (bridge?.latestSelection) return compactSelection(bridge.latestSelection);
        throw new Error("Source Browser est fermé ou aucun élément n'est sélectionné");
      },
    },
    inspect_enable: {
      description: "Active l'inspecteur visuel dans Source Browser (survol + clic pour sélectionner un élément).",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        if (!bridge) throw new Error("Bridge Source Browser indisponible");
        return bridge.request("inspect.enable", {});
      },
    },
    inspect_disable: {
      description: "Désactive l'inspecteur visuel dans Source Browser.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        if (!bridge) throw new Error("Bridge Source Browser indisponible");
        return bridge.request("inspect.disable", {});
      },
    },
    inspect_select: {
      description: "Sélectionne un élément par sélecteur CSS dans l'onglet actif de Source Browser. Utilise `additive: true` pour ajouter ou retirer un élément sans effacer la sélection en cours.",
      inputSchema: {
        type: "object",
        properties: { selector: { type: "string" }, additive: { type: "boolean" } },
        required: ["selector"],
      },
      async handler(args = {}) {
        if (!bridge) throw new Error("Bridge Source Browser indisponible");
        return bridge.request("inspect.select", { selector: args.selector, additive: Boolean(args.additive) });
      },
    },
    inspect_apply_style: {
      description: "Applique un aperçu visuel CSS (propriété/valeur) à un sélecteur dans l'onglet actif de Source Browser.",
      inputSchema: {
        type: "object",
        properties: {
          selector: { type: "string" },
          property: { type: "string" },
          value: { type: "string" },
        },
        required: ["selector", "property", "value"],
      },
      async handler(args = {}) {
        if (!bridge) throw new Error("Bridge Source Browser indisponible");
        return bridge.request("inspect.applyStyle", args);
      },
    },
    inspect_clear: {
      description: "Efface les surbrillances, boîtes et la sélection active de l'inspecteur dans la page active.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        return requireBridge(bridge).request("inspect.clear", {});
      },
    },
    source_find: {
      description: "Identifie les fichiers sources probables (Django, React, Flutter) correspondant à l'élément sélectionné ou au contexte fourni.",
      inputSchema: {
        type: "object",
        properties: {
          context: { type: "object", description: "Contexte ElementContext (optionnel : utilise la sélection courante)" },
          project_root: { type: "string" },
          framework: { type: "string", description: "auto, django, react, flutter, static" },
          limit: { type: "number" },
        },
      },
      async handler(args = {}) {
        const projectRoot = path.resolve(args.project_root || defaultProjectRoot);
        let context = args.context ?? null;
        if (!context && bridge) {
          try {
            const selection = await bridge.request("inspect.getSelection", {});
            context = selection?.context ?? selection ?? null;
          } catch {
            context = bridge.latestSelection?.context ?? bridge.latestSelection ?? null;
          }
        }
        if (!context) throw new Error("Aucun contexte fourni et aucune sélection active");
        return mapElementToSources(context, projectRoot, {
          framework: args.framework ?? "auto",
          limit: args.limit ?? 5,
        });
      },
    },
    project_explore: {
      description: "Explore la structure d'un projet (framework, fichiers et dépendances de base). Fallback Graphify.",
      inputSchema: {
        type: "object",
        properties: {
          project_root: { type: "string" },
          query: { type: "string", description: "Filtre texte sur les chemins de fichiers" },
          limit: { type: "number" },
        },
      },
      async handler(args = {}) {
        const projectRoot = path.resolve(args.project_root || defaultProjectRoot);
        const framework = detectFramework(projectRoot);
        let files = listProjectFiles(projectRoot, { maxFiles: 2000 }).map((file) =>
          path.relative(projectRoot, file).split(path.sep).join("/"),
        );
        if (args.query) {
          const needle = String(args.query).toLowerCase();
          files = files.filter((file) => file.toLowerCase().includes(needle));
        }
        const limit = args.limit ?? 200;
        return {
          tool: "ripgrep-fallback",
          projectRoot,
          framework,
          total: files.length,
          files: files.slice(0, limit),
          truncated: files.length > limit,
        };
      },
    },
    workspace_info: {
      description: "Retourne le projet cible, le framework, les commandes par défaut, les agents installés et l'état de l'environnement Source Browser.",
      inputSchema: { type: "object", properties: { project_root: { type: "string" } } },
      async handler(args = {}) {
        try {
          const info = await requireBridge(bridge).request("workspace.getInfo", {}, 5000);
          if (!args.project_root) return info;
          const projectRoot = path.resolve(args.project_root);
          const framework = detectFramework(projectRoot);
          return {
            ...info,
            projectRoot,
            framework,
            defaultTestCommand:
              framework === "flutter" ? "flutter test" : framework === "django" ? "python manage.py test" : "npm test",
            skillsDir: resolveSkillsDir(projectRoot),
          };
        } catch (error) {
          const projectRoot = path.resolve(args.project_root || defaultProjectRoot);
          const framework = detectFramework(projectRoot);
          return {
            projectRoot,
            framework,
            defaultTestCommand:
              framework === "flutter" ? "flutter test" : framework === "django" ? "python manage.py test" : "npm test",
            skillsDir: resolveSkillsDir(projectRoot),
            browser: { connected: false },
            note: error instanceof Error ? error.message : String(error),
          };
        }
      },
    },
    history_list: {
      description: "Retourne l'historique local des sélections, éditions visuelles et exécutions de compétences de la session active.",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Nombre maximum d'entrées par catégorie" },
        },
      },
      async handler() {
        return requireBridge(bridge).request("history.list", {});
      },
    },
    git_diff: {
      description: "Retourne git status et git diff du projet courant, pour examiner les modifications avant validation.",
      inputSchema: {
        type: "object",
        properties: {
          project_root: { type: "string" },
          file: { type: "string", description: "Restreindre le diff à un fichier" },
        },
      },
      async handler(args = {}) {
        const projectRoot = path.resolve(args.project_root || defaultProjectRoot);
        const status = await exec("git", ["status", "--short"], { cwd: projectRoot });
        if (!status.ok) throw new Error(status.stderr || status.error || "git status a échoué");
        const diffArgs = ["diff", "--no-color"];
        if (args.file) diffArgs.push("--", args.file);
        const diff = await exec("git", diffArgs, { cwd: projectRoot });
        return {
          projectRoot,
          status: status.stdout.trim(),
          diff: truncate(diff.stdout || diff.stderr, 30000),
        };
      },
    },
    tests_run: {
      description: "Exécute une commande de test dans le projet et retourne la sortie, le code de retour et la durée.",
      inputSchema: {
        type: "object",
        properties: {
          command: { type: "string", description: "Commande de test shell à exécuter dans le projet" },
          project_root: { type: "string" },
          timeout_ms: { type: "number", description: "Délai maximal en millisecondes (max 300000)" },
        },
        required: ["command"],
      },
      async handler(args = {}) {
        const projectRoot = path.resolve(args.project_root || defaultProjectRoot);
        const timeout = Math.min(Number(args.timeout_ms ?? 120000), 300000);
        const started = Date.now();
        const result = await exec("sh", ["-lc", args.command], { cwd: projectRoot, timeout });
        return {
          command: args.command,
          projectRoot,
          ok: result.ok,
          code: result.code,
          durationMs: Date.now() - started,
          stdout: truncate(result.stdout),
          stderr: truncate(result.stderr),
          timedOut: result.code === null || /timed out/i.test(result.error ?? ""),
        };
      },
    },
    desktop_status: {
      description: "Indique si Source Browser est connecté et la dernière sélection reçue.",
      inputSchema: { type: "object", properties: {} },
      async handler() {
        if (bridge) {
          try {
            await bridge.connect();
          } catch (error) {
            return {
              connected: false,
              latestSelection: compactSelection(bridge.latestSelection),
              error: error instanceof Error ? error.message : String(error),
            };
          }
        }
        return {
          connected: Boolean(bridge?.connected),
          latestSelection: compactSelection(bridge?.latestSelection),
        };
      },
    },
  };

  return {
    tools,
    list() {
      return Object.entries(tools).map(([name, definition]) => ({
        name,
        description: definition.description,
        inputSchema: definition.inputSchema,
      }));
    },
    async call(name, args = {}) {
      const tool = tools[name];
      if (!tool) throw new Error(`Outil inconnu: ${name}`);
      return tool.handler(args);
    },
  };
}
