import path from "node:path";

const STOPWORDS = new Set([
  "le", "la", "les", "un", "une", "des", "de", "du", "au", "aux", "et", "ou", "en", "dans", "sur",
  "pour", "par", "avec", "sans", "ce", "cette", "ces", "cet", "il", "elle", "on", "nous", "vous",
  "je", "tu", "est", "sont", "etre", "avoir", "que", "qui", "quoi", "dont", "ou", "a", "the", "of",
  "to", "and", "for", "with", "this", "that", "on", "in", "is", "it", "my", "me", "se", "ne", "pas",
  "plus", "moins", "tres", "bien", "faire", "peux", "veux", "faut", "comment", "pourquoi", "quel",
  "quelle", "quels", "quelles", "modifie", "changer", "change", "stp", "please",
]);

const SYNONYMS = {
  bouton: ["button", "btn"],
  button: ["bouton"],
  image: ["img", "picture"],
  image2: ["img"],
  formulaire: ["form", "input"],
  form: ["formulaire"],
  champ: ["input", "field", "label"],
  menu: ["nav", "navigation", "navbar"],
  carte: ["card"],
  card: ["carte"],
  couleur: ["color", "couleurs"],
  couleur2: ["couleur"],
  taille: ["size", "dimensions", "height", "width"],
  hauteur: ["height"],
  largeur: ["width"],
  police: ["font", "typographie", "font-family"],
  texte: ["text", "copy"],
  accessibilite: ["a11y", "accessibility", "wcag"],
  contraste: ["contrast"],
  clavier: ["keyboard"],
  telecharger: ["download"],
  telephone: ["mobile", "phone"],
  tablette: ["tablet"],
  ordinateur: ["desktop"],
  ecran: ["screen", "viewport", "page"],
  rejoue: ["replay", "rejouer"],
  enregistre: ["enregistrer", "record"],
  annuler: ["undo", "revert"],
  sauvegarde: ["checkpoint"],
  source: ["fichier", "code", "file"],
  fichier: ["file", "source"],
  composant: ["component", "widget"],
  widget: ["composant", "component"],
  flutter: ["dart", "widget"],
  django: ["template", "modele"],
  react: ["component", "tsx", "jsx"],
  test: ["tester", "tests", "testing", "playwright", "e2e"],
  tester: ["test", "tests"],
  parcours: ["scenario", "flow", "workflow"],
  scenario: ["parcours"],
  defaut: ["bug", "erreur", "error"],
  erreur: ["bug", "error"],
  design: ["ui", "ux", "graphique", "visuel"],
  graphique: ["design", "visuel"],
  dependance: ["dependances", "import", "architecture", "graphify"],
  architecture: ["graphify", "dependances", "structure"],
  responsive: ["responsif", "mobile", "breakpoint", "viewport"],
  responsif: ["responsive", "mobile"],
  regression: ["diff", "comparaison", "before", "after"],
  comparaison: ["compare", "diff", "regression"],
  inspecter: ["inspecter", "inspect", "selection", "selectionner"],
  selectionner: ["selection", "picker", "inspecter"],
  selection: ["selectionner", "picker"],
};

export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function tokenize(value) {
  const normalized = normalizeText(value);
  const raw = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  const tokens = new Set();
  for (const token of raw) {
    if (token.length < 2 || STOPWORDS.has(token)) continue;
    tokens.add(token);
    const stem = stemToken(token);
    if (stem) tokens.add(stem);
    for (const synonym of SYNONYMS[token] ?? []) tokens.add(synonym);
  }
  return tokens;
}

function stemToken(token) {
  if (token.length > 4 && token.endsWith("s")) return token.slice(0, -1);
  if (token.length > 5 && token.endsWith("es")) return token.slice(0, -2);
  if (token.length > 5 && token.endsWith("er")) return token.slice(0, -2);
  return null;
}

function includesPhrase(haystackNormalized, phraseNormalized) {
  if (!phraseNormalized) return false;
  return haystackNormalized.includes(phraseNormalized);
}

export function scoreSkill(skill, query) {
  const taskText = [query.task, query.context?.instruction, query.context?.description]
    .filter(Boolean)
    .join(" ");
  const contextText = [
    query.context?.mode,
    query.context?.framework,
    query.context?.selector,
    query.context?.url,
    Array.isArray(query.context?.files) ? query.context.files.join(" ") : query.context?.files,
    query.context?.elementType,
  ]
    .filter(Boolean)
    .join(" ");

  const normalizedTask = normalizeText(taskText);
  const normalizedContext = normalizeText(contextText);
  const taskTokens = tokenize(taskText);
  const contextTokens = tokenize(contextText);
  const allTokens = new Set([...taskTokens, ...contextTokens]);

  let score = 0;
  const reasons = [];

  for (const trigger of skill.triggers ?? []) {
    const normalizedTrigger = normalizeText(trigger);
    if (normalizedTask && includesPhrase(normalizedTask, normalizedTrigger)) {
      score += 6;
      reasons.push(`déclencheur: ${trigger}`);
      continue;
    }
    const triggerTokens = [...tokenize(trigger)];
    if (triggerTokens.length && triggerTokens.every((token) => allTokens.has(token))) {
      score += 3;
      reasons.push(`mots-clés déclencheur: ${trigger}`);
    }
  }

  for (const tag of skill.tags ?? []) {
    const tagTokens = [...tokenize(tag)];
    if (tagTokens.length && tagTokens.every((token) => allTokens.has(token))) {
      score += 2.5;
      reasons.push(`tag: ${tag}`);
    }
  }

  const nameTokens = [...tokenize(skill.id.replaceAll("-", " "))];
  const nameHits = nameTokens.filter((token) => allTokens.has(token));
  if (nameHits.length) {
    score += Math.min(nameHits.length * 1.8, 5);
    reasons.push(`nom: ${nameHits.join(", ")}`);
  }

  const descTokens = new Set(tokenize(skill.description));
  let descHits = 0;
  for (const token of allTokens) {
    if (descTokens.has(token)) descHits += 1;
  }
  if (descHits) {
    score += Math.min(descHits * 0.35, 3);
    reasons.push(`description: ${descHits} correspondances`);
  }

  const mode = normalizeText(query.context?.mode);
  if (mode && (skill.modes ?? []).map(normalizeText).includes(mode)) {
    score += 1.5;
    reasons.push(`mode: ${query.context.mode}`);
  }

  const framework = normalizeText(query.context?.framework);
  if (framework) {
    if (skill.id === "flutter-inspector") {
      if (framework === "flutter") {
        score += 4;
        reasons.push("framework: flutter");
      } else {
        score = 0;
        reasons.push("exclu: compétence Flutter sur projet non Flutter");
      }
    }
    if (skill.id === "source-mapping" && ["django", "react", "vue", "next", "flutter"].includes(framework)) {
      score += 1;
    }
  }

  if (skill.id === "visual-picker-context" && query.context?.selection) {
    score += 5;
    reasons.push("contexte: élément sélectionné");
  }

  if (skill.id === "git-diff-review" && query.context?.hasDiff) {
    score += 4;
    reasons.push("contexte: modifications Git en cours");
  }

  const agent = normalizeText(query.agent);
  if (agent && (skill.agents ?? []).length) {
    const allowed = skill.agents.map(normalizeText);
    if (!allowed.includes(agent) && !allowed.includes("generic")) {
      return { skill: skill.id, score: 0, reasons: [`agent non supporté: ${query.agent}`] };
    }
  }

  return { skill: skill.id, score: Math.round(score * 100) / 100, reasons };
}

export function selectSkills(catalog, query = {}, { limit = 5, threshold = 0.5 } = {}) {
  const skills = Array.isArray(catalog) ? catalog : catalog.skills ?? [];
  const scored = skills.map((skill) => scoreSkill(skill, query));
  const selected = scored
    .filter((entry) => entry.score >= threshold)
    .sort((a, b) => b.score - a.score || a.skill.localeCompare(b.skill))
    .slice(0, limit);
  const selectedIds = new Set(selected.map((entry) => entry.skill));
  const excluded = scored
    .filter((entry) => !selectedIds.has(entry.skill) && entry.reasons.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return {
    task: query.task ?? "",
    context: query.context ?? {},
    selected: selected.map((entry) => ({
      ...entry,
      skill: entry.skill,
      path: skills.find((skill) => skill.id === entry.skill)?.path ?? null,
    })),
    excluded,
    nextAction: selected.length
      ? `Charger et exécuter ${selected[0].skill} en premier`
      : "Aucune compétence pertinente : préciser la tâche ou le contexte",
  };
}

export function createSelectQuery({ task, mode, framework, agent, files, selection, hasDiff, url }) {
  return {
    task,
    agent,
    context: {
      mode,
      framework,
      agent,
      files: files ? String(files).split(",").map((item) => item.trim()).filter(Boolean) : undefined,
      selection,
      hasDiff,
      url,
    },
  };
}

export function resolveSkillsDir(repoRoot) {
  return path.join(repoRoot, ".agents", "skills");
}
