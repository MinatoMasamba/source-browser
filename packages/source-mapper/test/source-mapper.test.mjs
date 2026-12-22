import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { detectFramework, mapElementToSources } from "../src/index.mjs";

function makeProject(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "source-mapper-"));
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

test("détecte les frameworks à partir des fichiers du projet", () => {
  const django = makeProject({ "manage.py": "# django", "payments/templates/payments/home.html": "<h1>Hi</h1>" });
  assert.equal(detectFramework(django), "django");
  const flutter = makeProject({ "pubspec.yaml": "name: demo\n", "lib/main.dart": "void main() {}" });
  assert.equal(detectFramework(flutter), "flutter");
  const react = makeProject({ "package.json": JSON.stringify({ dependencies: { react: "18" } }), "src/App.tsx": "export default function App(){}" });
  assert.equal(detectFramework(react), "react");
});

test("mappe un bouton vers un template Django", () => {
  const root = makeProject({
    "manage.py": "# django",
    "payments/templates/payments/home.html": `<section class="hero">
  <button class="btn-primary" data-action="pay">Payer maintenant</button>
</section>`,
    "payments/templates/payments/other.html": "<div class=\"other\">Autre</div>",
    "payments/views.py": "def home(request): return None",
  });
  const result = mapElementToSources(
    {
      selector: "section.hero > button.btn-primary",
      tag: "button",
      className: "btn-primary",
      text: "Payer maintenant",
      attributes: { "data-action": "pay" },
      url: "http://localhost:8000/payments/home/",
    },
    root,
  );
  assert.equal(result.framework, "django");
  assert.equal(result.confidence, "high");
  assert.equal(result.candidates[0].file, "payments/templates/payments/home.html");
  assert.ok(result.candidates[0].line > 0);
});

test("mappe un composant React et ignore node_modules", () => {
  const root = makeProject({
    "package.json": JSON.stringify({ dependencies: { react: "18" } }),
    "src/components/PayButton.tsx": `export function PayButton() {
  return <button className="btn-pay" data-testid="pay">Confirmer le paiement</button>;
}`,
    "node_modules/lib/index.js": `export const x = '<button className="btn-pay">Confirmer le paiement</button>';`,
  });
  const result = mapElementToSources(
    {
      tag: "button",
      className: "btn-pay",
      text: "Confirmer le paiement",
      attributes: { "data-testid": "pay" },
      url: "http://localhost:5173/checkout",
    },
    root,
  );
  assert.equal(result.framework, "react");
  assert.equal(result.candidates[0].file, "src/components/PayButton.tsx");
  assert.ok(!result.candidates.some((candidate) => candidate.file.includes("node_modules")));
});

test("mappe un widget Flutter vers lib", () => {
  const root = makeProject({
    "pubspec.yaml": "name: demo\n",
    "lib/screens/pay_screen.dart": `class PayScreen extends StatelessWidget {
  Widget build(context) => ElevatedButton(onPressed: () {}, child: const Text('Payer'));
}`,
  });
  const result = mapElementToSources(
    { tag: "ElevatedButton", text: "Payer", frameworkHint: "flutter" },
    root,
    { framework: "flutter" },
  );
  assert.equal(result.framework, "flutter");
  assert.equal(result.candidates[0].file, "lib/screens/pay_screen.dart");
});

test("retourne une confiance faible sans indices", () => {
  const root = makeProject({ "index.html": "<button>Autre</button>" });
  const result = mapElementToSources({ tag: "div" }, root);
  assert.equal(result.confidence, "none");
  assert.equal(result.candidates.length, 0);
});
