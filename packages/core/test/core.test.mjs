import test from "node:test";
import assert from "node:assert/strict";
import { AGENTS, buildAgentPrompt, DEFAULT_AGENT_COMMANDS } from "../src/index.mjs";

const baseElement = {
  tag: "button",
  html: "<button>Payer</button>",
  text: "Payer",
  dimensions: { x: 10, y: 20, width: 200, height: 52 },
  keyStyles: { color: "#ffffff" },
  parent: { tag: "section", selector: "section.card" },
  url: "http://localhost:8000/",
  viewport: { width: 1280, height: 800 },
  probableSource: { framework: "django", candidates: [], confidence: "moyenne" },
};

test("le prompt agent inclut tous les éléments sélectionnés", () => {
  const primary = { ...baseElement, selector: "button.btn-primary", screenshotPath: "/tmp/primary.png" };
  const secondary = { ...baseElement, tag: "button", selector: "button.btn-secondary", html: "<button>Annuler</button>", text: "Annuler" };
  const prompt = buildAgentPrompt({
    instruction: "Harmonise les deux boutons",
    context: primary,
    elements: [primary, secondary],
    projectRoot: "/tmp/project",
    mode: "inspect",
  });

  assert.match(prompt, /## Éléments sélectionnés \(2\)/);
  assert.match(prompt, /"primary": true/);
  assert.match(prompt, /"primary": false/);
  assert.match(prompt, /button\.btn-primary/);
  assert.match(prompt, /button\.btn-secondary/);
  assert.match(prompt, /\/tmp\/primary\.png/);
});

test("le prompt agent reste compatible avec un seul élément", () => {
  const prompt = buildAgentPrompt({
    instruction: "Analyse ce bouton",
    context: { ...baseElement, selector: "button.btn-primary" },
    projectRoot: "/tmp/project",
  });

  assert.match(prompt, /## Contexte de l'élément sélectionné/);
  assert.match(prompt, /"selector": "button\.btn-primary"/);
  assert.doesNotMatch(prompt, /## Éléments sélectionnés/);
});

test("les commandes agents lisent le prompt via PROMPT_FILE et le prompt tronque les gros extraits source", () => {
  for (const command of Object.values(DEFAULT_AGENT_COMMANDS)) {
    assert.match(command, /PROMPT_FILE/);
  }
  assert.ok(AGENTS.includes("gemini"));
  assert.ok(AGENTS.includes("sa-agent"));
  assert.match(DEFAULT_AGENT_COMMANDS.gemini, /^gemini -p/);
  assert.match(DEFAULT_AGENT_COMMANDS["sa-agent"], /^sa-agent -quiet -events -prompt-file "\$PROMPT_FILE"/);
  const hugeExcerpt = "x".repeat(200000);
  const prompt = buildAgentPrompt({
    instruction: "Analyse",
    context: {
      ...baseElement,
      selector: "#eye",
      probableSource: {
        framework: "unknown",
        confidence: "moyenne",
        candidates: [{ file: "huge.js", line: 2, score: 0.8, reasons: ["classe: eye"], excerpt: hugeExcerpt }],
      },
    },
    projectRoot: "/tmp/project",
  });
  assert.ok(prompt.length < 12000, `prompt trop volumineux: ${prompt.length}`);
  assert.match(prompt, /huge\.js/);
  assert.ok(!prompt.includes(hugeExcerpt));
});

test("le prompt contient le protocole d'outils et les recommandations design/widget", () => {
  const prompt = buildAgentPrompt({
    instruction: "Refonds cette carte de paiement responsive",
    context: { ...baseElement, selector: "button.btn-primary" },
    projectRoot: "/tmp/project",
    mode: "design",
  });
  assert.match(prompt, /Protocole d'exécution Source Browser/);
  assert.match(prompt, /design_search/);
  assert.match(prompt, /widget_preview_placement/);
  assert.match(prompt, /browser_screenshot/);
  assert.match(prompt, /mcp_source_browser_browser_screenshot/);
  assert.match(prompt, /Protocole Design QA permanent/);
  assert.match(prompt, /Score A/);
  assert.match(prompt, /Laptop 1280×800/);
});
