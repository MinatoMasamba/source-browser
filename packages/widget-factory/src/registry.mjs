const FAMILIES = [
  { id: "actions", label: "Actions" },
  { id: "input", label: "Saisie" },
  { id: "collections", label: "Collections" },
  { id: "structure", label: "Structure" },
  { id: "navigation", label: "Navigation" },
  { id: "forms", label: "Formulaires" },
  { id: "feedback", label: "Affichage et retour utilisateur" },
];

export const WIDGET_FAMILIES = Object.freeze(FAMILIES);

const p = (key, label, type, def, extra = {}) => ({ key, label, type, default: def, ...extra });

const appearanceProps = [
  p("background", "Fond", "color", "#2563eb", { group: "appearance" }),
  p("color", "Texte", "color", "#ffffff", { group: "appearance" }),
  p("borderWidth", "Épaisseur bordure", "number", 0, { group: "appearance", min: 0, max: 12, unit: "px" }),
  p("borderColor", "Couleur bordure", "color", "#cbd5e1", { group: "appearance" }),
  p("radius", "Rayon", "number", 12, { group: "appearance", min: 0, max: 64, unit: "px" }),
  p("shadow", "Ombre", "select", "none", { group: "appearance", options: ["none", "sm", "md", "lg"] }),
  p("fontSize", "Taille du texte", "number", 15, { group: "appearance", min: 10, max: 48, unit: "px" }),
  p("fontWeight", "Graisse", "select", "600", { group: "appearance", options: ["400", "500", "600", "700"] }),
];

const dimensionProps = [
  p("width", "Largeur", "text", "auto", { group: "dimensions", placeholder: "auto, 100%, 240px" }),
  p("height", "Hauteur", "text", "auto", { group: "dimensions", placeholder: "auto, 44px" }),
  p("minWidth", "Largeur min", "text", "", { group: "dimensions" }),
  p("maxWidth", "Largeur max", "text", "", { group: "dimensions" }),
];

const layoutProps = [
  p("paddingX", "Marge horizontale", "number", 16, { group: "layout", min: 0, max: 96, unit: "px" }),
  p("paddingY", "Marge verticale", "number", 10, { group: "layout", min: 0, max: 96, unit: "px" }),
  p("gap", "Espacement", "number", 8, { group: "layout", min: 0, max: 64, unit: "px" }),
  p("align", "Alignement", "select", "center", { group: "layout", options: ["start", "center", "end", "stretch"] }),
];

const accessibilityProps = [
  p("ariaLabel", "Libellé accessible", "text", "", { group: "accessibility" }),
  p("reducedMotion", "Réduction des animations", "boolean", true, { group: "accessibility" }),
  p("keyboard", "Navigation clavier", "boolean", true, { group: "accessibility" }),
];

const responsiveProps = [
  p("mobile", "Mobile", "select", "stack", { group: "responsive", options: ["stack", "compact", "full", "hidden"] }),
  p("tablet", "Tablette", "select", "auto", { group: "responsive", options: ["auto", "compact", "full"] }),
  p("desktop", "Ordinateur", "select", "auto", { group: "responsive", options: ["auto", "full", "fixed"] }),
];

const stateProps = [
  p("disabled", "Désactivé", "boolean", false, { group: "states" }),
  p("loading", "Chargé / en cours", "boolean", false, { group: "states" }),
  p("error", "Erreur", "text", "", { group: "states" }),
];

const eventsButton = [
  { id: "click", label: "Clic", defaultEnabled: true },
  { id: "dblclick", label: "Double-clic", defaultEnabled: false },
  { id: "hover", label: "Survol", defaultEnabled: false },
  { id: "focus", label: "Focus", defaultEnabled: false },
];

const eventsInput = [
  { id: "input", label: "Saisie", defaultEnabled: true },
  { id: "change", label: "Changement", defaultEnabled: true },
  { id: "focus", label: "Focus", defaultEnabled: false },
  { id: "blur", label: "Perte de focus", defaultEnabled: false },
];

const eventsForm = [
  { id: "submit", label: "Soumission", defaultEnabled: true },
  { id: "invalid", label: "Validation invalide", defaultEnabled: true },
];

const ACTIONS = {
  submit: { id: "submit", label: "Soumettre le formulaire", kind: "native", status: "native" },
  navigate: { id: "navigate", label: "Naviguer", kind: "navigation", status: "native" },
  openModal: { id: "open-modal", label: "Ouvrir une fenêtre", kind: "ui", status: "native" },
  closeModal: { id: "close-modal", label: "Fermer la fenêtre", kind: "ui", status: "native" },
  toggle: { id: "toggle", label: "Basculer l'état", kind: "ui", status: "native" },
  unconnected: { id: "unconnected", label: "Action métier à connecter", kind: "business", status: "unconnected" },
};

function define(def) {
  const props = def.props ?? [];
  const variants = def.variants ?? { default: { label: "Par défaut", props: {} } };
  const defaultProps = Object.fromEntries(props.map((prop) => [prop.key, prop.default]));
  return {
    version: "1.0.0",
    description: "",
    acceptsChildren: false,
    slots: [],
    events: [],
    actions: [],
    variants,
    defaultVariant: "default",
    states: ["default", "hover", "focus", "disabled", "loading", "error"],
    ...def,
    props,
    defaultProps,
  };
}

const buttonBase = define({
  id: "button",
  name: "Bouton",
  family: "actions",
  category: "Bouton",
  description: "Bouton d'action accessible avec contenu texte, icône et états.",
  acceptsChildren: false,
  props: [
    p("text", "Texte", "text", "Valider", { group: "content", required: true }),
    p("icon", "Icône", "text", "", { group: "content", placeholder: "check, send, plus…" }),
    p("iconPosition", "Position de l'icône", "select", "start", { group: "content", options: ["start", "end"] }),
    p("type", "Type HTML", "select", "button", { group: "identity", options: ["button", "submit", "reset"] }),
    p("width", "Largeur", "text", "auto", { group: "dimensions", placeholder: "auto, 100%, 240px" }),
    p("height", "Hauteur", "text", "44px", { group: "dimensions" }),
    ...appearanceProps,
    ...layoutProps,
    ...stateProps,
    ...responsiveProps,
    ...accessibilityProps,
  ],
  variants: {
    default: { label: "Primaire", props: {} },
    secondary: { label: "Secondaire", props: { background: "#ffffff", color: "#0f172a", borderWidth: 1, borderColor: "#cbd5e1" } },
    danger: { label: "Danger", props: { background: "#dc2626" } },
    ghost: { label: "Discret", props: { background: "transparent", color: "#2563eb" } },
    compact: { label: "Compact", props: { paddingX: 10, paddingY: 6, fontSize: 13, height: "34px" } },
  },
  events: eventsButton,
  actions: [ACTIONS.submit, ACTIONS.navigate, ACTIONS.openModal, ACTIONS.unconnected],
  defaultEvents: [
    { event: "click", enabled: true, condition: "", action: { ...ACTIONS.unconnected }, loading: false, expectedResult: "", errorMessage: "L'action n'a pas pu être exécutée." },
  ],
});

const iconButton = define({
  ...buttonBase,
  id: "icon-button",
  name: "Bouton avec icône",
  description: "Bouton icône compact ; un libellé accessible est obligatoire.",
  props: buttonBase.props.map((prop) => {
    if (prop.key === "text") return p("text", "Texte (optionnel)", "text", "", { group: "content" });
    if (prop.key === "ariaLabel") return p("ariaLabel", "Libellé accessible", "text", "Action", { group: "accessibility", required: true });
    if (prop.key === "width") return p("width", "Largeur", "text", "44px", { group: "dimensions" });
    return prop;
  }),
  defaultProps: { ...buttonBase.defaultProps, icon: "plus", ariaLabel: "Action", width: "44px", paddingX: 0 },
});

const link = define({
  id: "link",
  name: "Lien",
  family: "actions",
  category: "Lien",
  description: "Lien de navigation sémantique.",
  props: [
    p("text", "Texte", "text", "En savoir plus", { group: "content", required: true }),
    p("href", "Destination", "text", "#", { group: "content", required: true }),
    p("target", "Cible", "select", "_self", { group: "content", options: ["_self", "_blank"] }),
    p("external", "Lien externe", "boolean", false, { group: "content" }),
    ...appearanceProps.map((prop) => (prop.key === "background" ? { ...prop, default: "transparent" } : prop.key === "color" ? { ...prop, default: "#2563eb" } : prop)),
    ...layoutProps,
    ...accessibilityProps,
  ],
  events: [{ id: "click", label: "Clic", defaultEnabled: true }],
  actions: [ACTIONS.navigate],
  defaultEvents: [{ event: "click", enabled: true, condition: "", action: { ...ACTIONS.navigate }, loading: false, expectedResult: "", errorMessage: "" }],
});

const toggle = define({
  id: "switch",
  name: "Interrupteur",
  family: "actions",
  category: "Interrupteur",
  description: "Interrupteur à bascule avec état coché.",
  props: [
    p("label", "Libellé", "text", "Activer", { group: "content" }),
    p("name", "Nom", "text", "switch", { group: "identity" }),
    p("checked", "Actif", "boolean", false, { group: "states" }),
    p("disabled", "Désactivé", "boolean", false, { group: "states" }),
    p("color", "Couleur active", "color", "#2563eb", { group: "appearance" }),
    ...accessibilityProps,
  ],
  events: [{ id: "change", label: "Changement", defaultEnabled: true }],
  actions: [ACTIONS.toggle, ACTIONS.unconnected],
  defaultEvents: [{ event: "change", enabled: true, condition: "", action: { ...ACTIONS.toggle }, loading: false, expectedResult: "", errorMessage: "" }],
});

const fieldBase = [
  p("label", "Libellé", "text", "Champ", { group: "content", required: true }),
  p("name", "Nom", "text", "field", { group: "identity", required: true }),
  p("placeholder", "Indice", "text", "", { group: "content" }),
  p("value", "Valeur initiale", "text", "", { group: "content" }),
  p("required", "Obligatoire", "boolean", false, { group: "states" }),
  p("disabled", "Désactivé", "boolean", false, { group: "states" }),
  p("error", "Message d'erreur", "text", "", { group: "states" }),
  p("helper", "Aide", "text", "", { group: "content" }),
  p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
  p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
  p("borderWidth", "Épaisseur bordure", "number", 1, { group: "appearance", min: 0, max: 8, unit: "px" }),
  p("borderColor", "Couleur bordure", "color", "#cbd5e1", { group: "appearance" }),
  p("radius", "Rayon", "number", 10, { group: "appearance", min: 0, max: 40, unit: "px" }),
  p("fontSize", "Taille du texte", "number", 15, { group: "appearance", min: 10, max: 32, unit: "px" }),
  p("width", "Largeur", "text", "100%", { group: "dimensions" }),
  p("paddingX", "Marge horizontale", "number", 12, { group: "layout", min: 0, max: 48, unit: "px" }),
  p("paddingY", "Marge verticale", "number", 10, { group: "layout", min: 0, max: 48, unit: "px" }),
  ...accessibilityProps,
];

const textField = define({
  id: "text-field",
  name: "Champ",
  family: "input",
  category: "Saisie",
  description: "Champ de saisie avec validation et libellé accessible.",
  props: [
    ...fieldBase,
    p("inputType", "Type de champ", "select", "text", { group: "identity", options: ["text", "email", "password", "tel", "number", "url"] }),
    p("autocomplete", "Autocomplétion", "text", "off", { group: "identity" }),
    p("minLength", "Longueur min", "number", 0, { group: "states", min: 0, max: 500 }),
    p("maxLength", "Longueur max", "number", 0, { group: "states", min: 0, max: 500 }),
    p("pattern", "Motif", "text", "", { group: "states" }),
  ],
  events: eventsInput,
  actions: [ACTIONS.unconnected],
  defaultEvents: [{ event: "input", enabled: true, condition: "", action: { ...ACTIONS.unconnected }, loading: false, expectedResult: "", errorMessage: "" }],
  variants: {
    default: { label: "Standard", props: {} },
    compact: { label: "Compact", props: { paddingY: 6, fontSize: 13 } },
  },
});

const textarea = define({
  ...textField,
  id: "textarea",
  name: "Zone de texte",
  family: "input",
  category: "Saisie",
  props: [
    ...textField.props.filter((prop) => prop.key !== "inputType" && prop.key !== "autocomplete"),
    p("rows", "Lignes", "number", 4, { group: "dimensions", min: 1, max: 20 }),
  ],
  defaultProps: { ...textField.defaultProps, label: "Message", name: "message", rows: 4 },
});

const checkbox = define({
  id: "checkbox",
  name: "Case à cocher",
  family: "input",
  category: "Saisie",
  description: "Case à cocher avec libellé et validation requise.",
  props: [
    p("label", "Libellé", "text", "J'accepte", { group: "content", required: true }),
    p("name", "Nom", "text", "consent", { group: "identity" }),
    p("value", "Valeur", "text", "yes", { group: "content" }),
    p("checked", "Coché", "boolean", false, { group: "states" }),
    p("required", "Obligatoire", "boolean", false, { group: "states" }),
    p("disabled", "Désactivé", "boolean", false, { group: "states" }),
    p("error", "Message d'erreur", "text", "", { group: "states" }),
    p("color", "Couleur", "color", "#2563eb", { group: "appearance" }),
    p("fontSize", "Taille du texte", "number", 14, { group: "appearance", min: 10, max: 28 }),
    ...accessibilityProps,
  ],
  events: [{ id: "change", label: "Changement", defaultEnabled: true }, { id: "focus", label: "Focus", defaultEnabled: false }],
  actions: [ACTIONS.unconnected],
  defaultEvents: [{ event: "change", enabled: true, condition: "", action: { ...ACTIONS.unconnected }, loading: false, expectedResult: "", errorMessage: "" }],
});

const radio = define({
  ...checkbox,
  id: "radio",
  name: "Bouton radio",
  family: "input",
  category: "Saisie",
  description: "Bouton radio appartenant à un groupe.",
  props: [
    ...checkbox.props.filter((prop) => prop.key !== "value"),
    p("group", "Groupe", "text", "choix", { group: "identity", required: true }),
    p("value", "Valeur", "text", "option-1", { group: "content", required: true }),
  ],
  defaultProps: { ...checkbox.defaultProps, label: "Option 1", group: "choix", name: "choix", value: "option-1", checked: true },
});

const select = define({
  ...textField,
  id: "select",
  name: "Sélecteur",
  family: "input",
  category: "Saisie",
  description: "Liste déroulante avec options et valeur initiale.",
  props: [
    ...textField.props.filter((prop) => !["inputType", "autocomplete", "minLength", "maxLength", "pattern"].includes(prop.key)),
    p("options", "Options", "options", [{ label: "Option 1", value: "option-1" }, { label: "Option 2", value: "option-2" }], { group: "content" }),
  ],
  defaultProps: { ...textField.defaultProps, label: "Sélection", name: "selection", options: [{ label: "Option 1", value: "option-1" }, { label: "Option 2", value: "option-2" }] },
});

const dateField = define({
  ...textField,
  id: "date",
  name: "Date",
  family: "input",
  category: "Saisie",
  props: [
    ...textField.props.filter((prop) => !["inputType", "autocomplete", "minLength", "maxLength", "pattern"].includes(prop.key)),
    p("min", "Date min", "text", "", { group: "states", placeholder: "AAAA-MM-JJ" }),
    p("max", "Date max", "text", "", { group: "states", placeholder: "AAAA-MM-JJ" }),
  ],
  defaultProps: { ...textField.defaultProps, label: "Date", name: "date", value: "" },
});

const search = define({
  ...textField,
  id: "search",
  name: "Recherche",
  family: "input",
  category: "Saisie",
  props: [
    ...textField.props.filter((prop) => !["inputType", "autocomplete", "minLength", "maxLength", "pattern"].includes(prop.key)),
    p("icon", "Icône", "text", "search", { group: "content" }),
  ],
  defaultProps: { ...textField.defaultProps, label: "Rechercher", name: "query", placeholder: "Rechercher…", inputType: "search" },
});

const item = define({
  id: "item",
  name: "Item",
  family: "collections",
  category: "Collection",
  description: "Élément de liste ou de grille.",
  props: [
    p("title", "Titre", "text", "Élément", { group: "content" }),
    p("description", "Description", "text", "", { group: "content" }),
    p("meta", "Métadonnée", "text", "", { group: "content" }),
    p("icon", "Icône", "text", "", { group: "content" }),
    p("selected", "Sélectionné", "boolean", false, { group: "states" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("borderWidth", "Épaisseur bordure", "number", 1, { group: "appearance", min: 0, max: 8 }),
    p("borderColor", "Couleur bordure", "color", "#e2e8f0", { group: "appearance" }),
    p("radius", "Rayon", "number", 10, { group: "appearance", min: 0, max: 40 }),
    p("paddingX", "Marge horizontale", "number", 12, { group: "layout", min: 0, max: 48 }),
    p("paddingY", "Marge verticale", "number", 10, { group: "layout", min: 0, max: 48 }),
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Contenu" }],
  events: [{ id: "click", label: "Clic", defaultEnabled: false }],
  actions: [ACTIONS.navigate, ACTIONS.unconnected],
});

const list = define({
  id: "list",
  name: "Liste",
  family: "collections",
  category: "Collection",
  description: "Liste d'items avec ajout, suppression et réorganisation des enfants.",
  props: [
    p("ordered", "Ordonnée", "boolean", false, { group: "content" }),
    p("gap", "Espacement", "number", 8, { group: "layout", min: 0, max: 48 }),
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Items" }],
  allowedChildren: ["item", "checkbox"],
  collection: { addLabel: "Ajouter un item", reorder: true, remove: true },
});

const checklist = define({
  id: "checklist",
  name: "Checklist",
  family: "collections",
  category: "Collection",
  description: "Checklist avec compteur et état indépendant par instance.",
  props: [
    p("title", "Titre", "text", "Tâches", { group: "content" }),
    p("tasks", "Tâches", "tasks", [{ id: "t1", label: "Première tâche", done: false }, { id: "t2", label: "Deuxième tâche", done: false }], { group: "content" }),
    p("showCounter", "Afficher le compteur", "boolean", true, { group: "content" }),
    p("counterFormat", "Format du compteur", "text", "{done}/{total}", { group: "content" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("borderWidth", "Épaisseur bordure", "number", 1, { group: "appearance", min: 0, max: 8 }),
    p("borderColor", "Couleur bordure", "color", "#e2e8f0", { group: "appearance" }),
    p("radius", "Rayon", "number", 12, { group: "appearance", min: 0, max: 40 }),
    p("paddingX", "Marge horizontale", "number", 16, { group: "layout", min: 0, max: 48 }),
    p("paddingY", "Marge verticale", "number", 14, { group: "layout", min: 0, max: 48 }),
    ...accessibilityProps,
  ],
  events: [{ id: "change", label: "Changement", defaultEnabled: true }],
  actions: [ACTIONS.unconnected],
  defaultEvents: [{ event: "change", enabled: true, condition: "", action: { ...ACTIONS.toggle }, loading: false, expectedResult: "", errorMessage: "" }],
});

const table = define({
  id: "table",
  name: "Tableau",
  family: "collections",
  category: "Collection",
  props: [
    p("caption", "Légende", "text", "Tableau", { group: "content" }),
    p("columns", "Colonnes", "options", [{ label: "Nom", value: "nom" }, { label: "Statut", value: "statut" }], { group: "content" }),
    p("rows", "Lignes", "rows", [{ nom: "Ligne 1", statut: "Actif" }], { group: "content" }),
    p("striped", "Lignes alternées", "boolean", true, { group: "appearance" }),
    p("compact", "Compact", "boolean", false, { group: "layout" }),
    ...accessibilityProps,
  ],
  events: [{ id: "click", label: "Clic sur ligne", defaultEnabled: false }],
  actions: [ACTIONS.unconnected],
});

const grid = define({
  id: "grid",
  name: "Grille",
  family: "collections",
  category: "Collection",
  description: "Grille responsive d'enfants.",
  props: [
    p("columns", "Colonnes", "number", 2, { group: "layout", min: 1, max: 6 }),
    p("gap", "Espacement", "number", 12, { group: "layout", min: 0, max: 48 }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Enfants" }],
  collection: { addLabel: "Ajouter un enfant", reorder: true, remove: true },
});

const container = define({
  id: "container",
  name: "Conteneur",
  family: "structure",
  category: "Structure",
  description: "Conteneur de composition avec enfants modifiables.",
  props: [
    p("tag", "Balise", "select", "div", { group: "identity", options: ["div", "section", "article", "aside", "main", "nav", "form"] }),
    p("maxWidth", "Largeur max", "text", "720px", { group: "dimensions" }),
    p("paddingX", "Marge horizontale", "number", 16, { group: "layout", min: 0, max: 96 }),
    p("paddingY", "Marge verticale", "number", 16, { group: "layout", min: 0, max: 96 }),
    p("gap", "Espacement", "number", 12, { group: "layout", min: 0, max: 64 }),
    p("direction", "Direction", "select", "column", { group: "layout", options: ["column", "row"] }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("borderWidth", "Épaisseur bordure", "number", 0, { group: "appearance", min: 0, max: 8 }),
    p("borderColor", "Couleur bordure", "color", "#e2e8f0", { group: "appearance" }),
    p("radius", "Rayon", "number", 12, { group: "appearance", min: 0, max: 64 }),
    p("shadow", "Ombre", "select", "none", { group: "appearance", options: ["none", "sm", "md", "lg"] }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Contenu" }],
});

const row = define({
  ...container,
  id: "row",
  name: "Ligne",
  description: "Disposition horizontale avec passage en colonne sur mobile.",
  props: container.props.map((prop) => (prop.key === "direction" ? { ...prop, default: "row" } : prop.key === "tag" ? { ...prop, default: "div" } : prop)),
  defaultProps: { ...container.defaultProps, direction: "row", gap: 12 },
});

const column = define({
  ...container,
  id: "column",
  name: "Colonne",
  props: container.props.map((prop) => (prop.key === "direction" ? { ...prop, default: "column" } : prop)),
});

const section = define({
  ...container,
  id: "section",
  name: "Section",
  props: container.props.map((prop) => (prop.key === "tag" ? { ...prop, default: "section" } : prop.key === "maxWidth" ? { ...prop, default: "960px" } : prop.key === "paddingY" ? { ...prop, default: 24 } : prop)),
});

const card = define({
  ...container,
  id: "card",
  name: "Carte",
  description: "Carte de contenu avec titre, texte et enfants.",
  props: [
    p("title", "Titre", "text", "Titre de la carte", { group: "content" }),
    p("subtitle", "Sous-titre", "text", "", { group: "content" }),
    ...container.props.filter((prop) => !["tag", "maxWidth", "direction", "gap", "radius", "shadow", "mobile", "tablet", "desktop", "ariaLabel", "reducedMotion", "keyboard"].includes(prop.key)),
    p("gap", "Espacement", "number", 10, { group: "layout", min: 0, max: 48 }),
    p("radius", "Rayon", "number", 16, { group: "appearance", min: 0, max: 64 }),
    p("shadow", "Ombre", "select", "md", { group: "appearance", options: ["none", "sm", "md", "lg"] }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  slots: [{ id: "header", label: "En-tête" }, { id: "default", label: "Contenu" }, { id: "footer", label: "Pied" }],
});

const header = define({
  ...container,
  id: "header",
  name: "En-tête",
  family: "structure",
  category: "Structure",
  description: "En-tête avec logo, navigation et profil.",
  props: [
    p("brand", "Marque", "text", "Mon site", { group: "content" }),
    p("logo", "Logo (URL ou texte)", "text", "", { group: "content" }),
    p("navItems", "Navigation", "options", [{ label: "Accueil", value: "#" }, { label: "Produits", value: "#produits" }], { group: "content" }),
    p("showProfile", "Afficher le profil", "boolean", true, { group: "content" }),
    p("profileName", "Nom du profil", "text", "Mon compte", { group: "content" }),
    p("sticky", "Collant", "boolean", false, { group: "layout" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("borderWidth", "Épaisseur bordure", "number", 1, { group: "appearance", min: 0, max: 8 }),
    p("borderColor", "Couleur bordure", "color", "#e2e8f0", { group: "appearance" }),
    p("paddingX", "Marge horizontale", "number", 20, { group: "layout", min: 0, max: 64 }),
    p("paddingY", "Marge verticale", "number", 12, { group: "layout", min: 0, max: 48 }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "brand", label: "Marque" }, { id: "nav", label: "Navigation" }, { id: "actions", label: "Actions / profil" }],
});

const footer = define({
  ...container,
  id: "footer",
  name: "Pied de page",
  props: [
    p("text", "Texte", "text", "© 2026 Mon site", { group: "content" }),
    ...container.props.filter((prop) => !["tag", "direction"].includes(prop.key)),
  ],
  slots: [{ id: "default", label: "Contenu" }],
});

const panel = define({
  ...container,
  id: "panel",
  name: "Panneau",
  description: "Panneau latéral ou encart structuré.",
  props: [
    p("title", "Titre", "text", "Panneau", { group: "content" }),
    ...container.props.filter((prop) => !["tag", "radius", "shadow"].includes(prop.key)),
    p("radius", "Rayon", "number", 14, { group: "appearance", min: 0, max: 64 }),
    p("shadow", "Ombre", "select", "sm", { group: "appearance", options: ["none", "sm", "md", "lg"] }),
  ],
});

const topbar = define({
  ...header,
  id: "topbar",
  name: "Barre supérieure",
  family: "navigation",
  category: "Navigation",
});

const bottombar = define({
  ...header,
  id: "bottombar",
  name: "Barre inférieure",
  family: "navigation",
  category: "Navigation",
  props: header.props.map((prop) => (prop.key === "showProfile" ? { ...prop, default: false } : prop)),
});

const sidebar = define({
  ...header,
  id: "sidebar",
  name: "Menu latéral",
  family: "navigation",
  category: "Navigation",
  props: header.props.map((prop) => (prop.key === "sticky" ? { ...prop, default: true } : prop)),
});

const tabs = define({
  id: "tabs",
  name: "Onglets",
  family: "navigation",
  category: "Navigation",
  description: "Onglets accessibles avec contenu associé.",
  props: [
    p("tabs", "Onglets", "options", [{ label: "Général", value: "general" }, { label: "Détails", value: "details" }], { group: "content" }),
    p("active", "Onglet actif", "text", "general", { group: "states" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("radius", "Rayon", "number", 10, { group: "appearance", min: 0, max: 32 }),
    p("paddingX", "Marge horizontale", "number", 12, { group: "layout", min: 0, max: 32 }),
    p("paddingY", "Marge verticale", "number", 8, { group: "layout", min: 0, max: 32 }),
    ...accessibilityProps,
  ],
  events: [{ id: "change", label: "Changement d'onglet", defaultEnabled: true }],
  actions: [ACTIONS.toggle],
  defaultEvents: [{ event: "change", enabled: true, condition: "", action: { ...ACTIONS.toggle }, loading: false, expectedResult: "", errorMessage: "" }],
});

const breadcrumb = define({
  id: "breadcrumb",
  name: "Fil d'Ariane",
  family: "navigation",
  category: "Navigation",
  props: [
    p("items", "Étapes", "options", [{ label: "Accueil", value: "#" }, { label: "Page", value: "#page" }], { group: "content" }),
    p("color", "Texte", "color", "#475569", { group: "appearance" }),
    p("fontSize", "Taille du texte", "number", 13, { group: "appearance", min: 10, max: 24 }),
    ...accessibilityProps,
  ],
  actions: [ACTIONS.navigate],
});

const menuItem = define({
  id: "menu-item",
  name: "Entrée de menu",
  family: "navigation",
  category: "Navigation",
  props: [
    p("label", "Libellé", "text", "Accueil", { group: "content" }),
    p("href", "Lien", "text", "#", { group: "content" }),
    p("icon", "Icône", "text", "", { group: "content" }),
    p("active", "Actif", "boolean", false, { group: "states" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("paddingX", "Marge horizontale", "number", 12, { group: "layout", min: 0, max: 32 }),
    p("paddingY", "Marge verticale", "number", 8, { group: "layout", min: 0, max: 32 }),
    p("radius", "Rayon", "number", 8, { group: "appearance", min: 0, max: 32 }),
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Sous-menu" }],
  events: [{ id: "click", label: "Clic", defaultEnabled: true }],
  actions: [ACTIONS.navigate],
});

const submenu = define({
  ...menuItem,
  id: "submenu",
  name: "Sous-menu",
  props: [
    ...menuItem.props,
    p("open", "Ouvert", "boolean", false, { group: "states" }),
  ],
});

const form = define({
  id: "form",
  name: "Formulaire",
  family: "forms",
  category: "Formulaire",
  description: "Formulaire composé avec validation native et barre d'actions.",
  props: [
    p("title", "Titre", "text", "Formulaire", { group: "content" }),
    p("description", "Description", "text", "", { group: "content" }),
    p("submitLabel", "Libellé du bouton", "text", "Envoyer", { group: "content" }),
    p("action", "Action (URL ou gestionnaire)", "text", "", { group: "events", placeholder: "ex: /contact ou validateForm" }),
    p("method", "Méthode", "select", "post", { group: "events", options: ["post", "get"] }),
    p("validation", "Validation", "select", "native", { group: "events", options: ["native", "custom", "none"] }),
    p("errorMessage", "Message d'erreur", "text", "Veuillez corriger les champs signalés.", { group: "states" }),
    p("successMessage", "Message de succès", "text", "Formulaire envoyé.", { group: "states" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("borderWidth", "Épaisseur bordure", "number", 1, { group: "appearance", min: 0, max: 8 }),
    p("borderColor", "Couleur bordure", "color", "#e2e8f0", { group: "appearance" }),
    p("radius", "Rayon", "number", 16, { group: "appearance", min: 0, max: 64 }),
    p("shadow", "Ombre", "select", "sm", { group: "appearance", options: ["none", "sm", "md", "lg"] }),
    p("paddingX", "Marge horizontale", "number", 20, { group: "layout", min: 0, max: 64 }),
    p("paddingY", "Marge verticale", "number", 20, { group: "layout", min: 0, max: 64 }),
    p("gap", "Espacement", "number", 14, { group: "layout", min: 0, max: 48 }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [
    { id: "fields", label: "Champs" },
    { id: "actions", label: "Barre d'actions" },
  ],
  events: eventsForm,
  actions: [ACTIONS.submit, ACTIONS.unconnected],
  defaultEvents: [
    { event: "submit", enabled: true, condition: "", action: { ...ACTIONS.submit }, loading: true, expectedResult: "Formulaire validé et soumis une seule fois", errorMessage: "La soumission a échoué." },
    { event: "invalid", enabled: true, condition: "", action: { ...ACTIONS.unconnected, label: "Afficher les erreurs" }, loading: false, expectedResult: "Erreurs visibles", errorMessage: "" },
  ],
});

const fieldGroup = define({
  id: "field-group",
  name: "Groupe de champs",
  family: "forms",
  category: "Formulaire",
  props: [
    p("legend", "Légende", "text", "Coordonnées", { group: "content" }),
    p("description", "Description", "text", "", { group: "content" }),
    p("gap", "Espacement", "number", 10, { group: "layout", min: 0, max: 48 }),
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Champs" }],
});

const actionsBar = define({
  id: "actions-bar",
  name: "Barre d'actions",
  family: "forms",
  category: "Formulaire",
  props: [
    p("align", "Alignement", "select", "end", { group: "layout", options: ["start", "center", "end", "between"] }),
    p("gap", "Espacement", "number", 10, { group: "layout", min: 0, max: 32 }),
    ...responsiveProps,
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Actions" }],
  collection: { addLabel: "Ajouter une action", reorder: true, remove: true },
});

const textWidget = define({
  id: "text",
  name: "Texte",
  family: "feedback",
  category: "Affichage",
  props: [
    p("text", "Texte", "text", "Texte", { group: "content", required: true }),
    p("as", "Niveau", "select", "p", { group: "identity", options: ["p", "span", "h1", "h2", "h3", "strong", "small"] }),
    p("color", "Couleur", "color", "#0f172a", { group: "appearance" }),
    p("fontSize", "Taille", "number", 15, { group: "appearance", min: 10, max: 72 }),
    p("fontWeight", "Graisse", "select", "400", { group: "appearance", options: ["400", "500", "600", "700"] }),
    p("align", "Alignement", "select", "start", { group: "layout", options: ["start", "center", "end"] }),
    ...accessibilityProps,
  ],
});

const image = define({
  id: "image",
  name: "Image",
  family: "feedback",
  category: "Affichage",
  props: [
    p("src", "Source", "text", "", { group: "content", required: true }),
    p("alt", "Texte alternatif", "text", "", { group: "accessibility", required: true }),
    p("width", "Largeur", "text", "100%", { group: "dimensions" }),
    p("height", "Hauteur", "text", "auto", { group: "dimensions" }),
    p("radius", "Rayon", "number", 12, { group: "appearance", min: 0, max: 64 }),
    p("fit", "Ajustement", "select", "cover", { group: "appearance", options: ["cover", "contain", "fill"] }),
    ...accessibilityProps,
  ],
});

const badge = define({
  id: "badge",
  name: "Badge",
  family: "feedback",
  category: "Affichage",
  props: [
    p("text", "Texte", "text", "Nouveau", { group: "content", required: true }),
    p("tone", "Ton", "select", "info", { group: "appearance", options: ["neutral", "info", "success", "warning", "danger"] }),
    p("background", "Fond", "color", "#dbeafe", { group: "appearance" }),
    p("color", "Texte", "color", "#1d4ed8", { group: "appearance" }),
    p("radius", "Rayon", "number", 999, { group: "appearance", min: 0, max: 999 }),
    p("paddingX", "Marge horizontale", "number", 8, { group: "layout", min: 0, max: 24 }),
    p("paddingY", "Marge verticale", "number", 2, { group: "layout", min: 0, max: 16 }),
    p("fontSize", "Taille", "number", 12, { group: "appearance", min: 9, max: 20 }),
    ...accessibilityProps,
  ],
});

const spinner = define({
  id: "spinner",
  name: "Indicateur",
  family: "feedback",
  category: "Retour utilisateur",
  props: [
    p("label", "Libellé", "text", "Chargement…", { group: "content" }),
    p("size", "Taille", "number", 24, { group: "dimensions", min: 12, max: 96 }),
    p("color", "Couleur", "color", "#2563eb", { group: "appearance" }),
    p("duration", "Durée (ms)", "number", 800, { group: "appearance", min: 200, max: 5000 }),
    ...accessibilityProps,
  ],
});

const progress = define({
  id: "progress",
  name: "Progression",
  family: "feedback",
  category: "Retour utilisateur",
  props: [
    p("label", "Libellé", "text", "Progression", { group: "content" }),
    p("value", "Valeur", "number", 60, { group: "states", min: 0, max: 100 }),
    p("max", "Maximum", "number", 100, { group: "states", min: 1, max: 1000 }),
    p("showValue", "Afficher la valeur", "boolean", true, { group: "content" }),
    p("color", "Couleur", "color", "#2563eb", { group: "appearance" }),
    p("trackColor", "Fond de piste", "color", "#e2e8f0", { group: "appearance" }),
    p("height", "Hauteur", "number", 8, { group: "dimensions", min: 4, max: 32 }),
    ...accessibilityProps,
  ],
});

const chart = define({
  id: "chart",
  name: "Graphique",
  family: "feedback",
  category: "Retour utilisateur",
  description: "Graphique simple en barres ou courbe, rendu sans dépendance.",
  props: [
    p("title", "Titre", "text", "Ventes mensuelles", { group: "content" }),
    p("chartType", "Type", "select", "bar", { group: "content", options: ["bar", "line"] }),
    p("data", "Données", "options", [{ label: "Jan", value: 12 }, { label: "Fév", value: 19 }, { label: "Mar", value: 15 }], { group: "content" }),
    p("color", "Couleur", "color", "#2563eb", { group: "appearance" }),
    p("height", "Hauteur", "number", 180, { group: "dimensions", min: 80, max: 600 }),
    ...accessibilityProps,
  ],
});

const alert = define({
  id: "alert",
  name: "Alerte",
  family: "feedback",
  category: "Retour utilisateur",
  props: [
    p("tone", "Ton", "select", "info", { group: "appearance", options: ["info", "success", "warning", "danger"] }),
    p("title", "Titre", "text", "Information", { group: "content" }),
    p("text", "Message", "text", "Voici une information importante.", { group: "content" }),
    p("dismissible", "Fermable", "boolean", false, { group: "states" }),
    p("background", "Fond", "color", "#eff6ff", { group: "appearance" }),
    p("color", "Texte", "color", "#1e3a8a", { group: "appearance" }),
    p("borderColor", "Bordure", "color", "#bfdbfe", { group: "appearance" }),
    p("radius", "Rayon", "number", 12, { group: "appearance", min: 0, max: 32 }),
    p("paddingX", "Marge horizontale", "number", 14, { group: "layout", min: 0, max: 40 }),
    p("paddingY", "Marge verticale", "number", 12, { group: "layout", min: 0, max: 40 }),
    ...accessibilityProps,
  ],
  events: [{ id: "close", label: "Fermeture", defaultEnabled: true }],
  actions: [ACTIONS.closeModal, ACTIONS.unconnected],
});

const notification = define({
  ...alert,
  id: "notification",
  name: "Notification",
  category: "Retour utilisateur",
  description: "Notification avec rôle live et fermeture accessible.",
  props: alert.props.map((prop) => (prop.key === "dismissible" ? { ...prop, default: true } : prop)),
  defaultProps: { ...alert.defaultProps, dismissible: true, title: "Notification", text: "Opération terminée." },
});

const modal = define({
  id: "modal",
  name: "Fenêtre modale",
  family: "feedback",
  category: "Retour utilisateur",
  description: "Fenêtre modale accessible avec piège de focus, Échap et retour du focus.",
  props: [
    p("title", "Titre", "text", "Confirmation", { group: "content" }),
    p("text", "Message", "text", "Voulez-vous continuer ?", { group: "content" }),
    p("triggerLabel", "Libellé du déclencheur", "text", "Ouvrir", { group: "content" }),
    p("open", "Ouverte", "boolean", false, { group: "states" }),
    p("closeLabel", "Libellé fermeture", "text", "Fermer", { group: "accessibility" }),
    p("background", "Fond", "color", "#ffffff", { group: "appearance" }),
    p("color", "Texte", "color", "#0f172a", { group: "appearance" }),
    p("radius", "Rayon", "number", 16, { group: "appearance", min: 0, max: 64 }),
    p("paddingX", "Marge horizontale", "number", 20, { group: "layout", min: 0, max: 64 }),
    p("paddingY", "Marge verticale", "number", 20, { group: "layout", min: 0, max: 64 }),
    ...accessibilityProps,
  ],
  acceptsChildren: true,
  slots: [{ id: "default", label: "Contenu" }, { id: "footer", label: "Pied" }],
  events: [{ id: "open", label: "Ouverture", defaultEnabled: true }, { id: "close", label: "Fermeture", defaultEnabled: true }],
  actions: [ACTIONS.openModal, ACTIONS.closeModal],
  defaultEvents: [
    { event: "open", enabled: true, condition: "", action: { ...ACTIONS.openModal }, loading: false, expectedResult: "Fenêtre visible et focus piégé", errorMessage: "" },
    { event: "close", enabled: true, condition: "", action: { ...ACTIONS.closeModal }, loading: false, expectedResult: "Fenêtre fermée et focus rendu", errorMessage: "" },
  ],
});

export const WIDGET_DEFINITIONS = Object.freeze([
  buttonBase, iconButton, link, toggle,
  textField, textarea, checkbox, radio, select, dateField, search,
  item, list, checklist, table, grid,
  container, row, column, section, card, header, footer, panel,
  topbar, bottombar, sidebar, tabs, breadcrumb, menuItem, submenu,
  form, fieldGroup, actionsBar,
  textWidget, image, badge, spinner, progress, chart, alert, notification, modal,
]);

export function createWidgetRegistry(definitions = WIDGET_DEFINITIONS) {
  const map = new Map();
  for (const def of definitions) {
    if (!def?.id) throw new Error("Définition de widget sans identifiant");
    if (map.has(def.id)) throw new Error(`Widget déjà enregistré: ${def.id}`);
    const normalized = def.props && def.defaultProps ? def : define(def);
    map.set(normalized.id, normalized);
  }
  return {
    families: WIDGET_FAMILIES,
    list() {
      return [...map.values()];
    },
    familiesWithCounts() {
      return FAMILIES.map((family) => ({
        ...family,
        widgets: [...map.values()].filter((def) => def.family === family.id).map((def) => def.id),
      }));
    },
    get(id) {
      return map.get(id) ?? null;
    },
    has(id) {
      return map.has(id);
    },
    register(definition) {
      if (!definition?.id) throw new Error("Définition de widget sans identifiant");
      if (map.has(definition.id)) throw new Error(`Widget déjà enregistré: ${definition.id}`);
      const normalized = definition.props && definition.defaultProps ? definition : define(definition);
      map.set(normalized.id, normalized);
      return normalized;
    },
    unregister(id) {
      return map.delete(id);
    },
    validate() {
      const issues = [];
      for (const def of map.values()) {
        if (!FAMILIES.some((family) => family.id === def.family)) issues.push(`${def.id}: famille inconnue ${def.family}`);
        if (!def.variants?.[def.defaultVariant]) issues.push(`${def.id}: variante par défaut absente`);
        const keys = new Set();
        for (const prop of def.props) {
          if (!prop.key || !prop.type) issues.push(`${def.id}: propriété incomplète`);
          if (keys.has(prop.key)) issues.push(`${def.id}: propriété dupliquée ${prop.key}`);
          keys.add(prop.key);
        }
        for (const event of def.events) {
          if (!event.id || !event.label) issues.push(`${def.id}: événement incomplet`);
        }
      }
      return issues;
    },
  };
}

export function sanitizePropsForStorage(props = {}) {
  const blocked = /password|secret|token|credit.?card|cvv|iban/i;
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (blocked.test(key)) continue;
    if (typeof value === "string" && /^(password|secret|token)$/i.test(key)) continue;
    clean[key] = value;
  }
  return clean;
}

export function resolveProps(model, instance) {
  const def = model.definition;
  const variant = model.variants?.[instance.variant ?? model.defaultVariant] ?? def.variants?.[instance.variant] ?? {};
  const base = { ...def.defaultProps, ...(model.defaultProps ?? {}), ...(variant.props ?? {}) };
  return { ...base, ...(instance.props ?? {}) };
}

export function describeWidgetConstraints(def) {
  return {
    acceptsChildren: Boolean(def.acceptsChildren),
    slots: def.slots ?? [],
    collection: def.collection ?? null,
    events: def.events ?? [],
    actions: def.actions ?? [],
    variants: Object.entries(def.variants ?? {}).map(([id, variant]) => ({ id, label: variant.label ?? id, props: variant.props ?? {} })),
  };
}
