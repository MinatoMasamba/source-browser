import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  createDesignLibrary,
  importLocalDesignResource,
  validateDesignCatalog,
} from "../src/index.mjs";

test("le catalogue Design Library est valide et distingue sources connectées et liens externes", () => {
  const library = createDesignLibrary();
  assert.deepEqual(library.validate(), []);
  assert.ok(validateDesignCatalog().length === 0);
  assert.ok(library.resources.length >= 30);
  assert.ok(library.categories.length >= 12);
  assert.ok(library.consectors === undefined);

  const internal = library.connectors.filter((connector) => connector.status === "connected");
  const external = library.connectors.filter((connector) => connector.status === "link");
  assert.ok(internal.some((connector) => connector.id === "catalog" && connector.capabilities.search));
  assert.ok(internal.some((connector) => connector.id === "skills" && connector.capabilities.skillContent));
  assert.ok(external.length >= 20);
  assert.ok(external.every((connector) => connector.capabilities.search === false));
  assert.ok(library.resources.every((resource) => !("preview" in resource)));
});

test("la recherche combine texte, catégories, technologies et filtres booléens", () => {
  const library = createDesignLibrary();
  const maquettes = library.search({ categories: ["maquettes"], type: "maquette" });
  assert.ok(maquettes.matched >= 3);
  assert.ok(maquettes.items.every((item) => item.category === "maquettes" && item.type === "maquette"));

  const fintech = library.search({ q: "paiement mobile fintech" });
  assert.ok(fintech.items.some((item) => item.id === "app-fintech-mobile"));

  const animated = library.search({ categories: ["animations"], animations: true });
  assert.ok(animated.matched >= 3);
  assert.ok(animated.items.every((item) => item.category === "animations" && item.animations));

  const reactCode = library.search({ technologies: ["React"], codeAvailable: true });
  assert.ok(reactCode.items.some((item) => item.id === "component-kpi-card"));
  assert.ok(reactCode.items.every((item) => item.codeAvailable));

  const localSkills = library.search({ categories: ["skills"], availableLocally: true });
  assert.equal(localSkills.matched, 4);
  assert.ok(localSkills.items.every((item) => item.localPath?.endsWith("SKILL.md")));
});

test("favoris, collections et fiche détaillée annotent les ressources", () => {
  const library = createDesignLibrary();
  const favorites = library.search({ favoriteIds: ["component-kpi-card", "chart-line"], favoritesOnly: true });
  assert.equal(favorites.matched, 2);
  assert.ok(favorites.items.every((item) => item.favorite));

  const collection = library.search({ collectionIds: ["ds-material-3", "icons-lucide"] });
  assert.deepEqual(collection.items.map((item) => item.id).sort(), ["ds-material-3", "icons-lucide"]);

  const detail = library.get("dashboard-analytics", { favoriteIds: ["dashboard-analytics"] });
  assert.equal(detail.resource.favorite, true);
  assert.equal(detail.connector.id, "untitled-ui");
  assert.equal(detail.connector.status, "link");
  assert.ok(detail.related.length > 0);
  assert.equal(library.get("introuvable"), null);
});

test("le prompt transmet les maquettes choisies avec leur provenance et leur licence", () => {
  const library = createDesignLibrary();
  const prompt = library.buildPrompt(["maquette-ai-landing", "skill-accessibility-audit"], {
    instruction: "Créer une landing page SaaS accessible",
  });
  assert.match(prompt, /Références Design Library sélectionnées/);
  assert.match(prompt, /Landing page produit IA/);
  assert.match(prompt, /Accessibility Audit/);
  assert.match(prompt, /Aucun aperçu synthétique ni image générée/);
  assert.match(prompt, /lien externe, non synchronisé/);
  assert.match(prompt, /Fichier local: \.agents\/skills\/accessibility-audit\/SKILL\.md/);
  assert.match(prompt, /## Demande\nCréer une landing page SaaS accessible/);
  assert.equal(library.buildPrompt([]), "");
  const withCode = library.buildPrompt(["component-kpi-card"]);
  assert.match(withCode, /Extrait de code fourni/);
  assert.match(withCode, /Revenu mensuel/);
});

test("la taxonomie, les huit natures et les sources externes demandées sont présentes", () => {
  const library = createDesignLibrary();
  assert.ok(library.categories.length >= 28);
  assert.ok(library.categories.every((category) => category.subcategories.length >= 5));
  assert.ok(library.categories.some((category) => category.subcategories.some((entry) => entry.code === "DASH-15")));
  assert.equal(library.resourceKinds.length, 8);
  assert.ok(library.resourceKinds.some((kind) => kind.id === "application-complete"));
  assert.ok(library.resourceKinds.some((kind) => kind.id === "animation"));
  assert.ok(library.resourceKinds.some((kind) => kind.id === "bibliotheque-technique"));
  assert.ok(library.connectors.length >= 80);
  const connected = library.connectors.filter((connector) => connector.status === "connected");
  assert.equal(connected.length, 2);
  assert.ok(library.connectors.some((connector) => connector.id === "skills-sh" && connector.status === "link"));
  assert.ok(library.connectors.some((connector) => connector.id === "gnome-hig" && connector.family === "desktop"));
  assert.ok(library.connectors.some((connector) => connector.id === "ui-ux-pro-max" && connector.family === "skills"));
  assert.deepEqual(library.validate(), []);
});

test("les filtres avancés combinent sous-catégorie, nature, format, couleur, source et import", () => {
  const library = createDesignLibrary();
  const subcategory = library.search({ category: "ecommerce", subcategory: "Paiement" });
  assert.ok(subcategory.matched >= 1);
  assert.ok(subcategory.items.every((item) => item.subcategory === "Paiement"));

  const applications = library.search({ resourceKinds: ["application-complete"] });
  assert.equal(applications.matched, 3);
  assert.ok(applications.items.every((item) => item.resourceKind === "application-complete" && item.category === "applications"));

  const animated = library.search({ resourceKinds: ["animation"], animations: true });
  assert.ok(animated.matched >= 3);
  assert.ok(animated.items.every((item) => item.resourceKind === "animation"));

  const indigo = library.search({ colors: ["indigo"] });
  assert.ok(indigo.items.some((item) => item.id === "component-button-set"));
  assert.ok(indigo.items.every((item) => item.colors.includes("indigo")));

  const formatted = library.search({ formats: ["Template"], type: "template" });
  assert.ok(formatted.matched >= 3);
  assert.ok(formatted.items.every((item) => item.format === "Template"));

  const localSources = library.search({ connectorStatus: ["connected"] });
  assert.equal(localSources.matched, 4);
  assert.ok(localSources.items.every((item) => item.connectorStatus === "connected"));

  const importable = library.search({ importable: true });
  assert.equal(importable.matched, 4);
  assert.ok(importable.items.every((item) => item.availableLocally && item.importable));
  assert.ok(library.facets.colors.some((facet) => facet.value === "indigo"));
  assert.ok(library.facets.resourceKinds.some((facet) => facet.value === "composant" && facet.count > 0));
});

test("un connecteur personnalisé s'enregistre sans modifier le cœur et les connecteurs externes restent non connectés", () => {
  const library = createDesignLibrary();
  const initialCount = library.connectors.length;
  const added = library.registerConnector({
    id: "custom-source",
    name: "Source personnalisée",
    kind: "external",
    status: "link",
    url: "https://example.com",
    description: "Lien externe ajouté par extension.",
    capabilities: { clone: true },
  });
  assert.equal(added.capabilities.search, false);
  assert.equal(added.capabilities.clone, true);
  assert.equal(library.connectors.length, initialCount + 1);
  assert.equal(library.validate().length, 0);
  assert.throws(() => library.registerConnector({ ...added, id: "custom-source" }), /déjà enregistré/);
  assert.throws(
    () => library.registerConnector({ ...added, id: "fake-connected", status: "connected" }),
    /preuve d'exécution/,
  );
  assert.throws(() => library.registerConnector({ ...added, id: "bad-url", url: "ftp://example.com" }), /URL externe invalide/);
});

test("l'import local copie uniquement les fichiers autorisés avec empreinte SHA-256", () => {
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), "sb-design-repo-"));
  const destRoot = fs.mkdtempSync(path.join(os.tmpdir(), "sb-design-imports-"));
  const sourceDir = path.join(repoRoot, ".agents", "skills", "impeccable-commands");
  fs.mkdirSync(sourceDir, { recursive: true });
  const sourceFile = path.join(sourceDir, "SKILL.md");
  fs.writeFileSync(sourceFile, "---\nname: impeccable\n---\nAudit visuel\n");
  fs.writeFileSync(path.join(repoRoot, "outside.txt"), "hors dépôt");

  const library = createDesignLibrary();
  const skill = library.get("skill-impeccable").resource;
  const imported = importLocalDesignResource({ resource: skill, repoRoot, destRoot });
  assert.equal(imported.resourceId, "skill-impeccable");
  assert.equal(imported.status, "imported");
  assert.equal(imported.license, "Local");
  assert.equal(imported.fingerprint.length, 64);
  assert.equal(imported.sizeBytes, fs.statSync(sourceFile).size);
  assert.ok(fs.existsSync(imported.localPath));
  assert.equal(fs.readFileSync(imported.localPath, "utf8"), fs.readFileSync(sourceFile, "utf8"));

  const external = library.get("component-button-set").resource;
  assert.throws(
    () => importLocalDesignResource({ resource: external, repoRoot, destRoot }),
    /Import non autorisé/,
  );
  assert.throws(
    () => importLocalDesignResource({ resource: { ...skill, localPath: "../outside.txt" }, repoRoot, destRoot }),
    /hors du dépôt/,
  );
});
