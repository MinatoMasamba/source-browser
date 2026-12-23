export const MODES = Object.freeze([
  "browse",
  "inspect",
  "edit",
  "ai-edit",
  "design",
  "test",
  "debug",
  "compare",
  "flutter",
]);

export const MODE_LABELS = Object.freeze({
  browse: "Browse",
  inspect: "Inspect",
  edit: "Edit",
  "ai-edit": "AI Edit",
  design: "Design",
  test: "Test",
  debug: "Debug",
  compare: "Compare",
  flutter: "Flutter",
});

export const AGENTS = Object.freeze(["sa-agent", "opencode", "claude-code", "codex", "gemini", "deepseek", "generic"]);

export const SOURCE_BROWSER_CAPABILITIES = Object.freeze([
  { tool: "capabilities_list", category: "système", description: "Liste toutes les capacités et outils MCP disponibles dans Source Browser" },
  { tool: "desktop_status", category: "système", description: "Vérifie la connexion au navigateur et la dernière sélection" },
  { tool: "browser_state", category: "navigateur", description: "URL, titre, chargement, historique arrière/avant et onglet actif" },
  { tool: "browser_navigate", category: "navigateur", description: "Navigue l'onglet actif vers une URL" },
  { tool: "browser_go_back", category: "navigateur", description: "Revient à la page précédente de l'onglet actif" },
  { tool: "browser_go_forward", category: "navigateur", description: "Avance à la page suivante de l'onglet actif" },
  { tool: "browser_reload", category: "navigateur", description: "Recharge l'onglet actif" },
  { tool: "browser_soft_refresh", category: "navigateur", description: "Actualise partiellement le DOM/CSS sans rechargement complet ni perte d'état" },
  { tool: "browser_set_viewport", category: "navigateur", description: "Définit un viewport responsive (desktop, tablet, mobile, mobileSmall) pour tester l'adaptation" },
  { tool: "browser_screenshot", category: "navigateur", description: "Capture le viewport actif et enregistre un PNG sur disque" },
  { tool: "browser_evaluate", category: "navigateur", description: "Exécute une expression JavaScript dans la page active et retourne sa valeur" },
  { tool: "browser_get_dom", category: "navigateur", description: "Extrait le HTML ou le texte d'un sélecteur CSS de la page active" },
  { tool: "browser_click", category: "navigateur", description: "Clique un élément de la page active par sélecteur CSS" },
  { tool: "browser_type", category: "navigateur", description: "Saisit du texte dans un champ de la page active, avec soumission optionnelle" },
  { tool: "browser_console", category: "navigateur", description: "Retourne les derniers messages console/logs de la page" },
  { tool: "inspect_get_selection", category: "inspecteur", description: "Retourne le ou les éléments sélectionnés (HTML, CSS calculé, dimensions, parent, capture)" },
  { tool: "inspect_enable", category: "inspecteur", description: "Active l'inspecteur visuel (survol + clic pour sélectionner)" },
  { tool: "inspect_disable", category: "inspecteur", description: "Désactive l'inspecteur visuel" },
  { tool: "inspect_select", category: "inspecteur", description: "Sélectionne un élément par sélecteur CSS dans l'onglet actif ; additive=true ajoute/retire sans effacer les autres" },
  { tool: "inspect_apply_style", category: "inspecteur", description: "Applique un aperçu CSS (propriété/valeur) à un sélecteur" },
  { tool: "inspect_clear", category: "inspecteur", description: "Efface les surbrillances, boîtes et la sélection active dans l'inspecteur" },
  { tool: "workspace_info", category: "workspace", description: "Projet cible, framework, racine, agents installés et état de l'environnement" },
  { tool: "project_explore", category: "workspace", description: "Explore l'arborescence du projet, son framework et ses dépendances de base" },
  { tool: "source_find", category: "workspace", description: "Identifie les fichiers sources probables d'un élément ou d'une sélection" },
  { tool: "git_diff", category: "workspace", description: "Retourne git status et git diff du projet" },
  { tool: "tests_run", category: "workspace", description: "Exécute une commande de test dans le projet et retourne code/sortie/durée" },
  { tool: "history_list", category: "workspace", description: "Historique local des sélections, éditions visuelles, exécutions de compétences et sessions" },
  { tool: "skills_list", category: "compétences", description: "Liste les compétences génériques installées" },
  { tool: "skills_select", category: "compétences", description: "Sélectionne automatiquement les compétences pertinentes selon la tâche, le mode, le framework et l'agent" },
  { tool: "skills_load", category: "compétences", description: "Charge le contenu complet (SKILL.md) d'une compétence" },
  { tool: "design_search", category: "design library", description: "Recherche maquettes, templates, composants et Agent Skills avec filtres, favoris et collections" },
  { tool: "design_get", category: "design library", description: "Retourne la fiche complète d'une ressource Design Library" },
  { tool: "design_sources", category: "design library", description: "Liste catégories, sources connectées ou liens externes et facettes" },
  { tool: "design_prompt", category: "design library", description: "Construit un prompt complet à partir des références Design Library choisies" },
  { tool: "design_favorite", category: "design library", description: "Ajoute ou retire une ressource des favoris Design Library" },
  { tool: "design_collections", category: "design library", description: "Liste, crée, ajoute ou retire des éléments dans les collections Design Library" },
  { tool: "design_history", category: "design library", description: "Retourne l'historique local des actions Design Library" },
  { tool: "widget_list_definitions", category: "widget factory", description: "Liste les 43 types de widgets, familles, schémas, variantes, emplacements et validation du registre" },
  { tool: "widget_list_instances", category: "widget factory", description: "Retourne modèles, instances, enfants, préréglages, placements et historique Widget Factory" },
  { tool: "widget_discover_actions", category: "widget factory", description: "Découvre les actions réellement présentes dans le projet sans inventer d'API" },
  { tool: "widget_create_from_description", category: "widget factory", description: "Crée un modèle et une instance de widget depuis une description en langage naturel" },
  { tool: "widget_update_instance", category: "widget factory", description: "Met à jour une instance, crée une variante ou met à jour le modèle partagé" },
  { tool: "widget_apply_instruction", category: "widget factory", description: "Applique une instruction naturelle à une instance en préservant identifiant, contenu et actions" },
  { tool: "widget_apply_effect", category: "widget factory", description: "Applique un effet configurable séparément des événements et actions" },
  { tool: "widget_remove_effect", category: "widget factory", description: "Retire un effet sans modifier contenu ni action" },
  { tool: "widget_save_preset", category: "widget factory", description: "Enregistre un effet comme préréglage réutilisable" },
  { tool: "widget_generate_code", category: "widget factory", description: "Génère le code html, react, tailwind ou flutter avec fichiers et avertissements" },
  { tool: "widget_list_placements", category: "widget factory", description: "Liste les placements, sources résolues, insertions et vérifications" },
  { tool: "widget_preview_placement", category: "widget factory", description: "Prévisualise le placement dans la page sans écriture, avec positions filtrées et portée répétée" },
  { tool: "widget_commit_placement", category: "widget factory", description: "Intègre durablement un placement HTML/template, recharge et vérifie la présence" },
  { tool: "widget_undo_placement", category: "widget factory", description: "Annule un placement intégré avec vérification d'empreinte" },
]);

export const EVENT_MARKER = "__SB_EVENT__";

export const MCP_PORT = 4317;

export const DEFAULT_AGENT_COMMANDS = Object.freeze({
  "sa-agent": 'sa-agent -quiet -events -prompt-file "$PROMPT_FILE"',
  opencode: 'opencode run --format json --agent build "$(cat "$PROMPT_FILE")"',
  "claude-code": 'claude -p "$(cat "$PROMPT_FILE")"',
  codex: 'codex exec "$(cat "$PROMPT_FILE")"',
  gemini: 'gemini -p "$(cat "$PROMPT_FILE")"',
  deepseek: 'deepseek "$(cat "$PROMPT_FILE")"',
  generic: 'cat "$PROMPT_FILE"',
});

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

export function buildAgentPlaybook({ instruction = "", mode = "ai-edit", hasSelection = false, hasVisualEdits = false } = {}) {
  const text = String(instruction ?? "").toLowerCase();
  const designIntent = ["design", "ui", "ux", "interface", "style", "css", "thème", "theme", "responsive", "mobile", "bouton", "carte", "page"].some((word) => text.includes(word)) || ["design", "ai-edit", "inspect"].includes(mode);
  const widgetIntent = ["widget", "composant", "formulaire", "bouton", "carte", "modale", "onglet", "badge", "alerte"].some((word) => text.includes(word));
  const lines = [
    "## Protocole d'exécution Source Browser",
    "Tu disposes d'outils réels : ne te contente pas de décrire ce que tu ferais. Appelle les outils pertinents et vérifie l'effet produit.",
    "Tu dois agir jusqu'au résultat : planifie brièvement, crée ou modifie réellement les fichiers du projet cible, puis vérifie le rendu et les tests. Ne t'arrête jamais après la seule analyse ou la simple lecture de la référence.",
    "",
    "1. **Constat** : relis la sélection et le contexte fournis. Utilise `inspect_get_selection` si tu dois rafraîchir la sélection, `inspect_select`/`browser_get_dom`/`browser_evaluate` pour inspecter le DOM et les styles réels.",
    "2. **Références et compétences** : charge les compétences sélectionnées ci-dessus. Pour une intention design, appelle `design_sources` puis `design_search` et `design_get` sur les références pertinentes ; n'invente jamais les propriétés d'une ressource externe.",
    "3. **Prototypage** : si la tâche concerne un widget ou un composant réutilisable, appelle `widget_list_definitions`, `widget_discover_actions`, puis `widget_preview_placement` avant `widget_commit_placement`. N'invente aucune API métier.",
    "4. **Implémentation** : modifie les sources du projet, formate, puis laisse le Fast Check technique se déclencher. Tu peux prévisualiser avec `inspect_apply_style` et `browser_soft_refresh`, mais la modification durable doit être dans les sources.",
    "5. **Preuves** : utilise `browser_console`, `browser_screenshot`, `browser_evaluate`/`browser_get_dom`, `tests_run` et `git_diff` pour vérifier le résultat. Ne prétends jamais qu'un rendu est visuellement vérifié sans capture et analyse disponibles.",
    "6. **Boucle de correction** : corrige les défauts confirmés, relance les vérifications, puis livre un bilan court avec preuves, fichiers modifiés et limites.",
    "",
    "### Protocole Design QA permanent",
    "- Définir avant le développement des objectifs mesurables et pondérés (audience, contraintes, références, éléments à préserver, critères de réussite) ; ne jamais modifier les objectifs initiaux pour faciliter la note.",
    "- Visualiser réellement le rendu (pas seulement le code) aux résolutions Desktop 1440×900, Laptop 1280×800, Tablette 768×1024 et Mobile 390×844, et tester les interactions.",
    "- Soumettre les captures, le prompt original, les objectifs et les tests fonctionnels à une inspection indépendante. Modèles prioritaires : GPT-6 Astra et Gemini 4 Neon ; secondaires : Gemini 4 Carbon, GPT-6.2 Sol, Gemini Helium ; double inspection Astra+Neon pour les interfaces complexes. Ne jamais simuler une inspection indisponible.",
    "- Produire deux scores sur 100 : Score A (objectifs initiaux) et Score B (objectifs supplémentaires définis par l'inspecteur). Les deux doivent être strictement supérieurs à 75.",
    "- Si un score est <= 75 : refuser la validation, corriger automatiquement, relancer l'application, refaire les captures et une nouvelle inspection, sans demander d'autorisation. Histori­ser chaque itération et préserver la meilleure version.",
    "- Si les deux scores sont > 75 : présenter le rendu, les scores, les critiques restantes et les améliorations possibles, puis demander à l'utilisateur s'il valide ou poursuit.",
    "- Ne jamais inventer de test, de capture ou de défaut ; un défaut critique, une exigence essentielle absente ou une régression majeure bloque la validation indépendamment de la note. Le rapport final indique le modèle inspecteur, les scores A/B/global, les itérations, les corrections, les critiques restantes et le verdict.",
    "",
    "### Outils recommandés pour cette mission",
  ];
  const tools = ["inspect_get_selection", "browser_console", "browser_screenshot", "tests_run", "git_diff"];
  if (hasSelection) tools.push("source_find", "browser_evaluate", "browser_get_dom");
  if (designIntent) tools.push("design_sources", "design_search", "design_get", "design_prompt", "skills_select");
  if (widgetIntent || designIntent) tools.push("widget_list_definitions", "widget_discover_actions", "widget_preview_placement");
  if (hasVisualEdits || ["edit", "ai-edit", "design", "debug"].includes(mode)) tools.push("inspect_apply_style", "browser_soft_refresh", "source_find");
  lines.push([...new Set(tools)].map((tool) => `- \`${tool}\``).join("\n"));
  lines.push("");
  lines.push("Pour SA_agent, ces outils MCP sont exposés sous la forme `mcp_source_browser_<outil>` (ex. `mcp_source_browser_browser_screenshot`). Utilise `capabilities_list` pour les noms exacts si nécessaire.");
  lines.push("");
  return lines.join("\n");
}

export function buildAgentPrompt({ instruction, context, elements = [], skills = [], files = [], visualEdits = [], history = [], injectedContext = "", projectRoot, skillsDir, mode = "ai-edit" }) {
  const lines = [];
  lines.push("# Mission Source Browser");
  lines.push("");
  lines.push(`Mode: ${mode}`);
  lines.push(`Projet: ${projectRoot ?? "(inconnu)"}`);
  lines.push(`Instruction utilisateur: ${instruction}`);
  lines.push("");
  if (Array.isArray(history) && history.length) {
    lines.push("## Historique récent de la session");
    lines.push("Reprends le contexte de ces échanges précédents pour répondre à la nouvelle instruction.");
    lines.push("");
    for (const entry of history) {
      const content = String(entry?.content ?? "").trim();
      if (!content) continue;
      lines.push(`### ${entry.role === "assistant" ? "Assistant" : "Utilisateur"}`);
      lines.push(content);
      lines.push("");
    }
  }
  if (skills.length) {
    lines.push("## Compétences sélectionnées");
    for (const skill of skills) {
      const id = skill.skill ?? skill.id;
      const skillPath = skill.path ?? (skillsDir ? `${skillsDir}/${id}/SKILL.md` : null);
      lines.push(`- ${id}${skill.reason ? ` (${skill.reason})` : ""}${skillPath ? ` — ${skillPath}` : ""}`);
    }
    lines.push("");
    const inlined = skills.filter((skill) => typeof skill.content === "string" && skill.content.trim());
    if (inlined.length) {
      lines.push("## Contenu des compétences à appliquer");
      for (const skill of inlined) {
        const id = skill.skill ?? skill.id;
        lines.push(`### ${id}`);
        lines.push("```markdown");
        lines.push(skill.content.trim());
        lines.push("```");
        lines.push("");
      }
    } else {
      lines.push(
        skillsDir
          ? `Lis les fichiers SKILL.md ci-dessus avant d'agir. Dossier des compétences : ${skillsDir}`
          : "Charge le SKILL.md de ces compétences avant d'agir (dossier .agents/skills).",
      );
      lines.push("");
    }
  }
  lines.push("## Outils connectés (MCP Source Browser)");
  const grouped = new Map();
  for (const capability of SOURCE_BROWSER_CAPABILITIES) {
    const bucket = grouped.get(capability.category) ?? [];
    bucket.push(`\`${capability.tool}\` (${capability.description})`);
    grouped.set(capability.category, bucket);
  }
  for (const [category, entries] of grouped) {
    lines.push(`- **${category}** : ${entries.join("; ")}`);
  }
  lines.push("- Le préfixe réel des outils dépend du client MCP (`source-browser_...`, `mcp__source-browser__...`, pour SA_agent `mcp_source_browser_...`, etc.) ; utilise `capabilities_list` ou `tools/list` pour obtenir les noms exacts.");
  lines.push("- Utilise ces outils MCP pour le navigateur, l'inspecteur, les captures, les compétences et l'inspection du projet. Pour lire/modifier les fichiers, lancer des commandes et chercher dans le code, utilise tes outils natifs dans le projet.");
  lines.push("- Si `desktop_status` indique `connected: true`, utilise `inspect_get_selection` pour récupérer le ou les éléments sélectionnés (`elements`) et leur capture.");
  lines.push("- Ne déduis jamais qu'une capacité manque sans avoir appelé `capabilities_list` ou `tools/list`.");
  lines.push("");
  lines.push(buildAgentPlaybook({
    instruction,
    mode,
    hasSelection: Boolean(context || (Array.isArray(elements) && elements.length)),
    hasVisualEdits: Array.isArray(visualEdits) && visualEdits.length > 0,
  }));
  if (files.length) {
    lines.push("## Fichiers ajoutés au contexte");
    for (const file of files) lines.push(`- ${file}`);
    lines.push("");
  }
  if (visualEdits.length) {
    lines.push("## Modifications visuelles à implémenter dans le code");
    lines.push("Ces changements ont été appliqués en aperçu dans le navigateur. Implémente-les dans les fichiers source du projet afin qu'ils restent après rechargement (ne laisse pas seulement un override temporaire).");
    for (const edit of visualEdits) {
      lines.push(`- \`${edit.selector}\` { ${edit.property}: ${edit.value}; }`);
    }
    lines.push("");
  }
  const selectedElements = [];
  const pushElement = (element) => {
    if (!element || typeof element !== "object") return;
    if (selectedElements.some((entry) => entry === element || (entry.selector && entry.selector === element.selector))) return;
    selectedElements.push(element);
  };
  if (context) pushElement(context);
  for (const element of Array.isArray(elements) ? elements : []) pushElement(element);

  if (selectedElements.length) {
    const multiple = selectedElements.length > 1;
    lines.push(multiple ? `## Éléments sélectionnés (${selectedElements.length})` : "## Contexte de l'élément sélectionné");
    if (multiple) {
      lines.push("L'utilisateur a sélectionné plusieurs éléments dans la page. Analyse et traite l'ensemble des éléments listés ci-dessous, pas seulement le principal (marqué `primary`).");
    }
    const compactElements = selectedElements.map((element, index) => ({
      index: index + 1,
      primary: index === 0,
      selector: element.selector,
      tag: element.tag,
      html: element.html,
      text: element.text,
      dimensions: element.dimensions,
      keyStyles: element.keyStyles,
      parent: element.parent,
      url: element.url,
      viewport: element.viewport,
      probableSource: compactProbableSource(element.probableSource),
      screenshotPath: element.screenshotPath ?? null,
      hasScreenshot: Boolean(element.screenshotPath || element.screenshot),
    }));
    lines.push("```json");
    lines.push(JSON.stringify(multiple ? compactElements : compactElements[0], null, 2));
    lines.push("```");
    lines.push("");
    const capturedElements = selectedElements
      .map((element, index) => ({ element, index }))
      .filter(({ element }) => element.screenshotPath || element.screenshot);
    if (capturedElements.length) {
      lines.push(multiple ? "## Captures d'écran des éléments sélectionnés" : "## Capture d'écran de l'élément sélectionné");
      let joinedPath = null;
      for (const { element, index } of capturedElements) {
        if (element.screenshotPath) {
          lines.push(`- Élément ${index + 1} (\`${element.selector}\`) : \`${element.screenshotPath}\``);
          if (!joinedPath) joinedPath = element.screenshotPath;
        }
      }
      if (joinedPath) {
        lines.push("La capture de l'élément principal est jointe à la mission lorsque l'agent le permet (OpenCode `--file`, Codex `--image`) et chaque PNG reste lisible par son chemin. Utilise-les pour vérifier visuellement les couleurs, la typographie, les espacements et l'état rendu.");
      } else {
        lines.push("Une capture d'écran est disponible dans le contexte de sélection (`screenshot`) ; utilise `inspect_get_selection` ou `browser_screenshot` pour obtenir un fichier PNG.");
      }
      lines.push("");
    }
  }
  if (String(injectedContext ?? "").trim()) {
    lines.push("## Contexte Design Library injecté");
    lines.push("Utilise ces références comme contexte de conception. Ne restitue pas ce bloc intégralement dans ta réponse finale.");
    lines.push(String(injectedContext).trim());
    lines.push("");
  }
  lines.push("## Consignes");
  lines.push("- Travaille uniquement dans le projet cible : n'utilise jamais /tmp ni un chemin externe au projet. Télécharge les ressources et crée les fichiers de travail sous la racine du projet (par exemple assets/ ou .agent-cache/).");
  lines.push("- Modifie uniquement le périmètre nécessaire et garde le code idiomatique du projet.");
  lines.push("- Vérifie les changements avec les tests ou outils disponibles.");
  lines.push("- Ne committe pas et n'expose aucun secret.");
  return lines.join("\n");
}

export function createSelectionSummary(context) {
  if (!context) return null;
  const dims = context.dimensions ?? {};
  return {
    selector: context.selector,
    tag: context.tag,
    size: `${Math.round(dims.width ?? 0)}×${Math.round(dims.height ?? 0)}`,
    text: (context.text ?? "").slice(0, 80),
    url: context.url,
  };
}
