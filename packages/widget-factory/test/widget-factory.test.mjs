import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  WIDGET_FAMILIES,
  createWidgetFactory,
  createWidgetRegistry,
  discoverProjectActions,
  generateWidget,
  buildPreviewScript,
  locateTargetInContent,
  sanitizePropsForStorage,
  validateEffect,
} from "../src/index.mjs";
import { createStore } from "../../storage/src/index.mjs";

function tempProject(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "widget-factory-"));
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

const FIXTURE = `<!doctype html>
<html lang="fr">
<body>
  <main>
    <h1 id="titre">Demande de paiement</h1>
    <form id="checkout" action="/payer">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" required>
      <button type="submit" class="btn-primary" data-action="pay">Payer maintenant</button>
      <button type="button" class="btn-secondary" data-action="cancel">Annuler</button>
    </form>
    <section class="cards">
      <article class="card" data-key="c1"><h2>Carte 1</h2></article>
      <article class="card" data-key="c2"><h2>Carte 2</h2></article>
      <article class="card" data-key="c3"><h2>Carte 3</h2></article>
    </section>
  </main>
  <script>
    window.validateForm = async function(data) { window.__submitted = (window.__submitted || 0) + 1; return true; };
  </script>
</body>
</html>
`;

function makeFactory(options = {}) {
  return createWidgetFactory({ registry: createWidgetRegistry(), idFactory: (() => { let i = 0; return (prefix) => `${prefix}-${++i}`; })(), ...options });
}

test("registre extensible couvre toutes les familles sans erreur", () => {
  const registry = createWidgetRegistry();
  assert.deepEqual(registry.validate(), []);
  const familyIds = new Set(registry.list().map((def) => def.family));
  for (const family of WIDGET_FAMILIES) assert.ok(familyIds.has(family.id), `famille ${family.id} couverte`);
  assert.ok(registry.list().length >= 40);
  const custom = registry.register({
    id: "rating",
    name: "Note",
    family: "feedback",
    props: [{ key: "value", label: "Valeur", type: "number", default: 3 }],
  });
  assert.equal(registry.get("rating").id, "rating");
  assert.equal(custom.defaultProps.value, 3);
  assert.ok(registry.validate().length === 0);
});

test("bouton de soumission : description, propriétés, effet, code HTML sémantique", () => {
  const factory = makeFactory();
  const { model, instance } = factory.createFromDescription('Crée un bouton de soumission bleu « Valider », arrondi à 12 px, avec un zoom de 3 % au survol pendant 160 ms.');
  assert.equal(model.widgetType, "button");
  assert.equal(instance.props.text, "Valider");
  assert.equal(instance.props.background, "#2563eb");
  assert.equal(instance.props.radius, 12);
  assert.equal(instance.props.type, "submit");
  assert.equal(instance.effects[0].trigger, "hover");
  assert.equal(instance.effects[0].intensity, 1.03);
  assert.equal(instance.effects[0].duration, 160);
  assert.equal(instance.effects[0].returnToInitial, true);
  const code = factory.generateInstance(instance.id, "html");
  assert.match(code.html, /<button[^>]*type="submit"/);
  assert.match(code.html, />Valider</);
  assert.match(code.css, /scale\(1\.03\)/);
  assert.match(code.css, /160ms/);
  assert.match(code.css, /prefers-reduced-motion: reduce/);
  assert.match(code.css, /hover: hover/);
});

test("instances indépendantes, variantes et mise à jour de modèle", () => {
  const factory = makeFactory();
  const { model, instance } = factory.createFromDescription("Crée une checklist de trois tâches avec un compteur.");
  assert.equal(instance.props.tasks.length, 3);
  const copy = factory.duplicateInstance(instance.id);
  factory.updateInstance(instance.id, { props: { tasks: instance.props.tasks.map((task, i) => ({ ...task, done: i < 2 })) } });
  const original = factory.getInstance(instance.id);
  const duplicate = factory.getInstance(copy.id);
  assert.equal(original.props.tasks.filter((task) => task.done).length, 2);
  assert.equal(duplicate.props.tasks.filter((task) => task.done).length, 0);
  const html = factory.generateInstance(instance.id, "html");
  assert.match(html.html, /2\/3/);
  assert.match(html.html, /data-widget-instance="inst-/, "identifiant propre à l'instance");
  const dupHtml = factory.generateInstance(copy.id, "html");
  assert.match(dupHtml.html, /0\/3/);
  assert.ok(html.css.includes(`.wf-${instance.id}`));
  assert.ok(dupHtml.css.includes(`.wf-${copy.id}`));

  const variant = factory.updateInstanceWithMode(copy.id, {}, "variant", { variantName: "Compacte" });
  assert.ok(variant.variantId);
  assert.ok(factory.getModel(model.id).variants[variant.variantId]);
  assert.ok(factory.getModel(model.id).variants.default, "variante originale conservée");

  const currentModel = factory.getModel(model.id);
  const preview = factory.previewModelUpdate(instance.id);
  assert.ok(preview.affected.some((entry) => entry.id === instance.id));
  assert.ok(preview.affected.some((entry) => entry.id === copy.id));
  assert.equal(preview.nextVersion, currentModel.version + 1);
  const updated = factory.updateInstanceWithMode(instance.id, {}, "model");
  assert.equal(updated.model.version, currentModel.version + 1);
  assert.equal(updated.model.defaultProps.showCounter, true);
});

test("effet séparé : préréglage, application et retrait sans toucher à l'action", () => {
  const factory = makeFactory();
  const { instance } = factory.createFromDescription('Crée un bouton bleu « Envoyer »');
  const actionBefore = JSON.stringify(factory.getInstance(instance.id).events);
  const effect = { trigger: "hover", property: "transform.scale", effect: "zoom", intensity: 1.03, duration: 160, delay: 0, easing: "ease-out", repeat: "1", returnToInitial: true };
  assert.deepEqual(validateEffect(effect), []);
  const preset = factory.saveEffectPreset({ name: "Zoom 3 %", effect });
  assert.equal(factory.listPresets()[0].name, "Zoom 3 %");
  const applied = factory.applyEffect(instance.id, { ...preset.effect, enabled: true }, { presetId: preset.id });
  assert.equal(applied.effects.length, 1);
  assert.equal(JSON.stringify(applied.events), actionBefore);
  const removed = factory.removeEffect(instance.id, applied.effects[0].id);
  assert.equal(removed.effects.length, 0);
  assert.equal(JSON.stringify(removed.events), actionBefore);
  const instructions = factory.applyInstruction(instance.id, "Rends-le plus compact");
  assert.equal(instructions.changed, true);
  assert.equal(instructions.instance.id, instance.id);
  assert.equal(instructions.instance.props.text, "Envoyer");
  assert.equal(JSON.stringify(instructions.instance.events), actionBefore);
  const variant = factory.applyInstruction(instance.id, "Crée une variante");
  assert.equal(variant.action, "variant");
  assert.ok(factory.getModel(instance.modelId).variants.default);
});

test("formulaire de contact composé : enfants modifiables individuellement", () => {
  const factory = makeFactory();
  const { instance } = factory.createFromDescription("Crée un formulaire de contact");
  assert.equal(instance.children.length, 4);
  const fields = instance.children.filter((child) => child.slot === "fields");
  assert.equal(fields.length, 3);
  const bar = instance.children.find((child) => child.slot === "actions");
  assert.equal(bar.children.length, 2);
  const submit = bar.children.find((child) => child.props.type === "submit");
  const updated = factory.updateInstance(submit.id, { props: { text: "Envoyer maintenant", icon: "send" } });
  assert.equal(updated.props.text, "Envoyer maintenant");
  const root = factory.getInstance(instance.id);
  assert.equal(root.children.find((child) => child.id === bar.id).children.find((child) => child.id === submit.id).props.icon, "send");
  const fieldCount = root.children.filter((child) => child.slot === "fields").length;
  assert.equal(fieldCount, 3, "les champs et la validation restent intacts");
  const html = factory.generateInstance(instance.id, "html");
  assert.match(html.html, /<form/);
  assert.match(html.html, /type="email"/);
  assert.match(html.html, /required/);
  assert.match(html.html, /Envoyer maintenant/);
  assert.match(html.js, /checkValidity/);
  assert.match(html.js, /submitting/);
  const beforeOrder = bar.children.map((child) => child.id);
  const reordered = factory.reorderChildren(bar.id, "default", [beforeOrder[1], beforeOrder[0]]);
  assert.equal(reordered.children[0].id, beforeOrder[1]);
  const added = factory.addChild(bar.id, { modelId: factory.listModels().find((m) => m.widgetType === "button").id, props: { text: "Aide" } });
  assert.equal(factory.getInstance(bar.id).children.length, 3);
  factory.removeChild(bar.id, added.id);
  assert.equal(factory.getInstance(bar.id).children.length, 2);
});

test("adaptateurs React, Tailwind et Flutter avec avertissements ciblés", () => {
  const factory = makeFactory();
  const { instance } = factory.createFromDescription('Crée un bouton bleu « Valider » avec un zoom de 3 % au survol pendant 160 ms');
  const react = factory.generateInstance(instance.id, "react");
  assert.equal(react.files.length, 2);
  assert.match(react.files[0].content, /export default function/);
  assert.match(react.files[0].content, /<button/);
  assert.match(react.files[1].content, /wf-button/);
  const tailwind = factory.generateInstance(instance.id, "tailwind");
  assert.equal(tailwind.files.length, 1);
  assert.match(tailwind.files[0].content, /hover:scale-\[1\.03\]/);
  assert.match(tailwind.files[0].content, /bg-\[#2563eb\]/);
  const flutter = factory.generateInstance(instance.id, "flutter");
  assert.match(flutter.files[0].content, /ElevatedButton/);
  assert.match(flutter.files[0].content, /MaterialApp/);
  const checklist = factory.createFromDescription("Crée une checklist de 3 tâches avec un compteur");
  const flutterChecklist = factory.generateInstance(checklist.instance.id, "flutter");
  assert.match(flutterChecklist.files[0].content, /CheckboxListTile/);
  assert.match(flutterChecklist.files[0].content, /_done\.length/);
});

test("placement : prévisualisation sans écriture, commit durable, idempotence, annulation ciblée", () => {
  const projectRoot = tempProject({ "index.html": FIXTURE });
  const store = createStore(":memory:");
  const factory = createWidgetFactory({ storage: store, projectRoot });
  const { instance } = factory.createFromDescription('Crée un bouton de soumission bleu « Valider », arrondi à 12 px, avec un zoom de 3 % au survol pendant 160 ms.');
  const selection = {
    probableSource: { candidates: [{ file: "index.html", line: 11, framework: "static", confidence: "high" }] },
    context: {
      selector: "button.btn-secondary",
      tag: "button",
      className: "btn-secondary",
      attributes: { "data-action": "cancel" },
      text: "Annuler",
      html: '<button type="button" class="btn-secondary" data-action="cancel">Annuler</button>',
      url: "http://127.0.0.1:8000/",
      ancestors: [{ tag: "form", selector: "#checkout" }, { tag: "main", selector: "main" }],
    },
  };
  const preview = factory.previewPlacement({ instanceId: instance.id, selection, position: "after", framework: "static" });
  assert.equal(preview.status, "preview");
  assert.equal(preview.source.supported, true);
  assert.equal(preview.source.file, "index.html");
  assert.equal(preview.target.path.at(-1).tag, "button");
  assert.ok(preview.target.allowedPositions.some((entry) => entry.id === "after"));
  assert.ok(!preview.target.allowedPositions.some((entry) => entry.id === "inside-start"), "un bouton ne reçoit pas d'enfant widget");
  const before = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.equal(before, FIXTURE, "la prévisualisation n'écrit rien");
  const script = buildPreviewScript({ ...preview.preview, selector: preview.target.selector, position: preview.position, instanceId: instance.id });
  assert.match(script, /data-widget-factory-preview/);
  assert.match(script, /insertAdjacentElement/);

  const committed = factory.commitPlacement(preview.id);
  assert.equal(committed.placement.status, "committed");
  const after = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.ok(after.includes(`widget-factory:start ${preview.id}`));
  assert.ok(after.includes('data-widget-instance="' + instance.id + '"'));
  const cancelIndex = after.indexOf("Annuler");
  const widgetIndex = after.indexOf(`data-widget-instance="${instance.id}"`);
  assert.ok(widgetIndex > cancelIndex, "widget inséré après le bouton Annuler");
  const again = factory.commitPlacement(preview.id);
  assert.equal(again.alreadyApplied, true);
  const afterAgain = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.equal(afterAgain.match(new RegExp(`widget-factory:start ${preview.id}`, "g")).length, 1, "pas de doublon");
  const otherEdit = afterAgain.replace("Demande de paiement", "Demande modifiée");
  fs.writeFileSync(path.join(projectRoot, "index.html"), otherEdit);
  const undone = factory.undoPlacement(preview.id);
  assert.equal(undone.removed, true);
  assert.equal(undone.placement.status, "undone");
  const finalContent = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.ok(!finalContent.includes(`data-widget-instance="${instance.id}"`));
  assert.ok(finalContent.includes("Demande modifiée"), "modification indépendante préservée");
  assert.ok(factory.getInstance(instance.id), "modèle et instance conservés");
  const reopened = createWidgetFactory({ storage: store, projectRoot });
  assert.ok(reopened.listModels().length >= 1);
  assert.ok(reopened.listInstances().some((entry) => entry.id === instance.id));
  assert.ok(reopened.listPlacements().some((entry) => entry.id === preview.id && entry.status === "undone"));
  store.close();
});

test("cible input : pas d'enfants ; cible modifiée : commit refusé ; cible répétée : portée obligatoire", () => {
  const projectRoot = tempProject({ "index.html": FIXTURE });
  const factory = createWidgetFactory({ projectRoot });
  const { instance } = factory.createFromDescription('Crée un badge « Nouveau »');
  const inputSelection = {
    probableSource: { candidates: [{ file: "index.html", line: 8, framework: "static" }] },
    context: { selector: "#email", tag: "input", id: "email", attributes: { name: "email" }, text: "", ancestors: [{ tag: "form", selector: "#checkout" }] },
  };
  assert.throws(() => factory.previewPlacement({ instanceId: instance.id, selection: inputSelection, position: "inside-end" }), /interdite/i);
  const inputAnalysis = factory.previewPlacement({ instanceId: instance.id, selection: inputSelection, position: "after" });
  assert.ok(!inputAnalysis.target.allowedPositions.some((entry) => entry.id === "inside-start"));
  assert.ok(!inputAnalysis.target.allowedPositions.some((entry) => entry.id === "inside-end"));
});

test("cible répétée : ambiguïté sans clé stable, écriture uniquement après portée explicite", async () => {
  const projectRoot = tempProject({ "index.html": FIXTURE });
  const factory = createWidgetFactory({ projectRoot });
  const { instance } = factory.createFromDescription('Crée un badge « Nouveau »');
  const baseContext = {
    selector: "section.cards > article.card:nth-of-type(2)",
    tag: "article",
    className: "card",
    attributes: {},
    text: "Carte 2",
    ancestors: [{ tag: "section", selector: "section.cards" }],
  };
  const selection = {
    probableSource: { candidates: [{ file: "index.html", line: 13, framework: "static" }] },
    context: { ...baseContext, repeat: { count: 3, totalSiblings: 3, stableKey: null, stable: false } },
  };
  const needsScope = factory.previewPlacement({ instanceId: instance.id, selection, position: "inside-end" });
  assert.equal(needsScope.status, "needs-scope");
  assert.equal(needsScope.choices.length, 2);
  assert.throws(() => factory.commitPlacement(needsScope.id), /portée|cible/i);
  assert.equal(fs.readFileSync(path.join(projectRoot, "index.html"), "utf8"), FIXTURE);
  const ambiguous = factory.previewPlacement({ instanceId: instance.id, selection, position: "inside-end", scope: "single" });
  assert.equal(ambiguous.status, "ambiguous");
  assert.throws(() => factory.commitPlacement(ambiguous.id), /clé stable|ambigu/i);
  assert.equal(fs.readFileSync(path.join(projectRoot, "index.html"), "utf8"), FIXTURE);

  const stableSelection = {
    ...selection,
    context: { ...selection.context, repeat: { count: 3, totalSiblings: 3, stableKey: "c2", stable: true } },
  };
  const single = factory.previewPlacement({ instanceId: instance.id, selection: stableSelection, position: "inside-end", scope: "single" });
  assert.equal(single.status, "preview");
  const singleCommit = factory.commitPlacement(single.id);
  assert.equal(singleCommit.placement.status, "committed");
  const singleContent = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.equal((singleContent.match(new RegExp(`data-widget-instance="${instance.id}"`, "g")) ?? []).length, 1, "une seule carte modifiée");

  const all = factory.previewPlacement({ instanceId: instance.id, selection, position: "inside-end", scope: "all" });
  const allCommit = factory.commitPlacement(all.id);
  assert.equal(allCommit.placement.status, "committed");
  const allContent = fs.readFileSync(path.join(projectRoot, "index.html"), "utf8");
  assert.equal((allContent.match(new RegExp(`data-widget-instance="${instance.id}"`, "g")) ?? []).length, 4, "3 cartes + l'insertion précédente");
  factory.undoPlacement(all.id);
  factory.undoPlacement(single.id);
  assert.equal(fs.readFileSync(path.join(projectRoot, "index.html"), "utf8"), FIXTURE);
});

test("cible modifiée entre prévisualisation et commit : refus sans écriture", () => {
  const projectRoot = tempProject({ "index.html": FIXTURE });
  const factory = createWidgetFactory({ projectRoot });
  const { instance } = factory.createFromDescription('Crée un badge « Nouveau »');
  const selection = {
    probableSource: { candidates: [{ file: "index.html", line: 12, framework: "static" }] },
    context: { selector: "button.btn-primary", tag: "button", className: "btn-primary", attributes: { "data-action": "pay" }, text: "Payer maintenant", ancestors: [{ tag: "form", selector: "#checkout" }] },
  };
  const preview = factory.previewPlacement({ instanceId: instance.id, selection, position: "after" });
  const modified = FIXTURE.replace("Payer maintenant", "Payer autrement");
  fs.writeFileSync(path.join(projectRoot, "index.html"), modified);
  assert.throws(() => factory.commitPlacement(preview.id), /changé|introuvable/i);
  assert.equal(fs.readFileSync(path.join(projectRoot, "index.html"), "utf8"), modified);
});

test("source non HTML : prévisualisation possible mais aucune écriture durable", () => {
  const projectRoot = tempProject({ "src/App.tsx": "export function App(){ return <button className=\"btn\">Go</button>; }" });
  const factory = createWidgetFactory({ projectRoot });
  const { instance } = factory.createFromDescription('Crée un badge « Nouveau »');
  const selection = {
    probableSource: { candidates: [{ file: "src/App.tsx", line: 1, framework: "react" }] },
    context: { selector: "button.btn", tag: "button", className: "btn", text: "Go", ancestors: [] },
  };
  const preview = factory.previewPlacement({ instanceId: instance.id, selection, position: "after", framework: "react" });
  assert.equal(preview.source.supported, false);
  assert.match(preview.warnings.join(" "), /React|non disponible|prévisualisation/i);
  assert.throws(() => factory.commitPlacement(preview.id), /non disponible|React/i);
  assert.equal(fs.readFileSync(path.join(projectRoot, "src/App.tsx"), "utf8"), 'export function App(){ return <button className="btn">Go</button>; }');
  assert.ok(factory.generateInstance(instance.id, "react").files[0].content.includes("export default function"));
});

test("sécurité : secrets retirés des modèles et instances", () => {
  const clean = sanitizePropsForStorage({ text: "ok", password: "secret", apiToken: "abc", secretKey: "x", normal: "keep" });
  assert.deepEqual(clean, { text: "ok", normal: "keep" });
  const factory = makeFactory();
  const { instance } = factory.createFromDescription('Crée un bouton bleu « Envoyer »');
  factory.updateInstance(instance.id, { props: { token: "abc", text: "Envoyer" } });
  assert.equal(factory.getInstance(instance.id).props.token, undefined);
});

test("découverte des actions existantes du projet sans invention d'API", () => {
  const projectRoot = tempProject({
    "index.html": FIXTURE,
    "src/actions.js": "export async function submitOrder(data) { return data; }\nexport function handlePayment() {}\nexport const unrelated = 4;",
    "package.json": JSON.stringify({ dependencies: { react: "18" } }),
  });
  const result = discoverProjectActions(projectRoot, { framework: "react" });
  assert.equal(result.framework, "react");
  const names = result.actions.map((entry) => entry.name);
  assert.ok(names.includes("submitOrder"));
  assert.ok(names.includes("handlePayment"));
  assert.ok(!names.includes("unrelated"));
  assert.ok(result.actions.every((entry) => entry.file && entry.line > 0));
});

test("prévisualisation, validations et placements répétés multiples", () => {
  const content = FIXTURE;
  const matches = locateTargetInContent(content, { tag: "article", className: "card", text: "Carte 2" }, { all: true });
  assert.equal(matches.length, 3);
  const factory = makeFactory();
  const form = factory.createFromDescription("Crée un formulaire de contact").instance;
  assert.deepEqual(factory.validateInstance(form.id), []);
  assert.throws(() => factory.createInstance({ modelId: factory.listModels().find((m) => m.widgetType === "button").id, props: { text: "" } }), /Texte est obligatoire/);
  const formModel = factory.listModels().find((m) => m.widgetType === "form");
  assert.throws(() => factory.addChild(formModel.id, { modelId: factory.listModels().find((m) => m.widgetType === "button").id }), /Instance introuvable/);
});
