import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildManifest, createSelectQuery, selectSkills, syncAdapters, validateSkillsDir, ensureRelativeSymlink } from "../src/index.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SKILLS_DIR = path.join(REPO_ROOT, ".agents", "skills");

const BASELINE_12 = [
  "accessibility-audit",
  "design-audit",
  "flutter-inspector",
  "git-diff-review",
  "graphify-explorer",
  "natural-testing",
  "responsive-studio",
  "session-replay",
  "smart-skill-selector",
  "source-mapping",
  "visual-picker-context",
  "visual-regression",
];

const DESIGN_50 = [
  "dashboard-typology",
  "three-tier-metric-hierarchy",
  "five-second-fz-scan",
  "number-formatting-context",
  "chart-selection-grammar",
  "recharts-tremor-charts",
  "echarts-high-volume-viz",
  "visx-d3-custom-viz",
  "tanstack-table-server",
  "virtualized-grid-freshness",
  "gpu-animation-constraints",
  "animate-curves-frequency",
  "motion-layout-transitions",
  "calibrated-spring-physics",
  "css-scroll-driven-animations",
  "view-transitions-api",
  "css-linear-spring-approximation",
  "reduced-motion-safety",
  "micro-interactions-delight",
  "advanced-effects-webgl",
  "frontend-design",
  "impeccable-commands",
  "ui-ux-pro-max",
  "taste-frontend",
  "hallmark-brand-extraction",
  "distinctive-editorial-frontend",
  "typeset-typography",
  "colorize-chromatic",
  "distill-layout-anti-cards",
  "clarify-onboarding-ux-writing",
  "dtcg-tokens",
  "token-architecture-oklch",
  "tailwind-v4-theme",
  "tailwind-v4-pitfalls",
  "design-product-docs",
  "agentic-design-governance",
  "figma-fidelity-implementation",
  "accessible-headless-primitives",
  "accessible-overlays-command-palette",
  "normalize-search-ux",
  "wcag-contrast-color",
  "wcag-touch-target-focus",
  "aria-dynamic-semantics",
  "web-design-guidelines-audit",
  "react-best-practices",
  "complete-state-model",
  "stress-test-state-machine",
  "responsive-adaptability",
  "deterministic-audit-ci",
  "ui-polish-performance",
];

test("les 62 compétences (12 de base + 50 design) sont présentes et valides", () => {
  const report = validateSkillsDir(SKILLS_DIR);
  assert.equal(report.count, 62);
  assert.equal(report.valid, true, JSON.stringify(report.results.filter((r) => !r.valid), null, 2));
  assert.equal(new Set(report.ids).size, 62);
  for (const id of [...BASELINE_12, ...DESIGN_50]) {
    assert.ok(report.ids.includes(id), `compétence manquante: ${id}`);
  }
  assert.deepEqual(report.ids, [...report.ids].sort((a, b) => a.localeCompare(b)));
});

test("le manifeste contient les métadonnées multi-agents", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  assert.equal(manifest.count, 62);
  for (const skill of manifest.skills) {
    assert.equal(skill.valid, true);
    assert.ok(skill.description.length > 40);
    assert.ok(skill.tags.length > 0, `${skill.id} sans tags`);
    assert.ok(skill.triggers.length > 0, `${skill.id} sans triggers`);
    assert.ok(skill.agents.includes("generic"), `${skill.id} sans agent generic`);
    assert.ok(skill.files.some((file) => file.path === "SKILL.md"));
  }
});

test("le sélecteur choisit l'accessibilité pour un audit de contraste", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const result = selectSkills(manifest, createSelectQuery({ task: "audit accessibilité contraste insuffisant sur ce bouton" }));
  assert.equal(result.selected[0].skill, "accessibility-audit");
});

test("le sélecteur choisit le source mapping pour localiser un composant React", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const result = selectSkills(
    manifest,
    createSelectQuery({ task: "où est le fichier source probable de ce composant react", framework: "react" }),
  );
  assert.ok(result.selected.some((entry) => entry.skill === "source-mapping"));
});

test("le sélecteur choisit les tests naturels pour un scénario Playwright", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const result = selectSkills(manifest, createSelectQuery({ task: "teste le parcours utilisateur avec un scénario playwright" }));
  assert.equal(result.selected[0].skill, "natural-testing");
});

test("le sélecteur choisit Flutter Inspector uniquement pour Flutter", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const flutter = selectSkills(manifest, createSelectQuery({ task: "inspecte ce widget flutter", framework: "flutter" }));
  assert.ok(flutter.selected.some((entry) => entry.skill === "flutter-inspector"));
  const react = selectSkills(manifest, createSelectQuery({ task: "inspecte ce widget flutter", framework: "react" }));
  assert.ok(!react.selected.some((entry) => entry.skill === "flutter-inspector"));
});

test("le sélecteur active la revue Git quand un diff est présent", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const result = selectSkills(manifest, createSelectQuery({ task: "montre les changements", hasDiff: true }));
  assert.ok(result.selected.some((entry) => entry.skill === "git-diff-review"));
});

test("le sélecteur ne renvoie rien pour une tâche vide", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const result = selectSkills(manifest, createSelectQuery({ task: "" }));
  assert.equal(result.selected.length, 0);
});

test("le sélecteur applique la compatibilité agents", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  for (const agent of ["opencode", "claude-code", "codex", "gemini", "deepseek"]) {
    const result = selectSkills(manifest, createSelectQuery({ task: "audit accessibilité contraste", agent }));
    assert.ok(result.selected.some((entry) => entry.skill === "accessibility-audit"), agent);
  }
  const restricted = {
    skills: [
      {
        id: "restricted-skill",
        description: "Compétence réservée à un seul agent pour tester le filtrage.",
        tags: ["audit"],
        triggers: ["audit accessibilité"],
        modes: ["inspect"],
        agents: ["opencode"],
      },
    ],
  };
  const excluded = selectSkills(restricted, createSelectQuery({ task: "audit accessibilité", agent: "deepseek" }));
  assert.equal(excluded.selected.length, 0);
  const allowed = selectSkills(restricted, createSelectQuery({ task: "audit accessibilité", agent: "opencode" }));
  assert.equal(allowed.selected[0].skill, "restricted-skill");
});

test("le sélecteur route les tâches dashboard, dataviz, motion et design system vers les skills design", () => {
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  const cases = [
    ["conçois un dashboard avec hiérarchie des KPI et 3 niveaux de métriques", "dashboard-typology"],
    ["choisis un graphique pour une série de 50 000 points avec ECharts", "echarts-high-volume-viz"],
    ["anime une transition de layout avec Motion et ressort", "motion-layout-transitions"],
    ["définis des tokens DTCG en OKLCH et projette-les dans Tailwind v4", "dtcg-tokens"],
    ["audite les contrastes WCAG et les cibles tactiles", "wcag-contrast-color"],
    ["optimise les performances React et le LCP du dashboard", "react-best-practices"],
  ];
  for (const [task, expected] of cases) {
    const result = selectSkills(manifest, createSelectQuery({ task }));
    assert.ok(
      result.selected.some((entry) => entry.skill === expected),
      `${task} → ${expected} attendu, obtenu: ${result.selected.map((e) => e.skill).join(", ")}`,
    );
  }
});

test("sync crée les adaptateurs dans un dépôt temporaire", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "source-browser-skills-"));
  fs.mkdirSync(path.join(tmp, ".agents", "skills"), { recursive: true });
  fs.cpSync(SKILLS_DIR, path.join(tmp, ".agents", "skills"), { recursive: true });
  const manifest = buildManifest(path.join(tmp, ".agents", "skills"), { repoRoot: tmp });
  const results = syncAdapters(tmp, manifest);
  assert.ok(fs.lstatSync(path.join(tmp, ".claude", "skills")).isSymbolicLink());
  assert.ok(fs.lstatSync(path.join(tmp, ".codex", "skills")).isSymbolicLink());
  assert.ok(fs.lstatSync(path.join(tmp, "skills")).isSymbolicLink());
  assert.ok(fs.existsSync(path.join(tmp, ".opencode", "opencode.jsonc")));
  assert.ok(fs.existsSync(path.join(tmp, ".mcp.json")));
  assert.ok(fs.existsSync(path.join(tmp, "mcp.json")));
  const saMcpConfig = JSON.parse(fs.readFileSync(path.join(tmp, "mcp.json"), "utf8"));
  const saServer = saMcpConfig.servers.find((server) => server.name === "source-browser");
  assert.ok(saServer);
  assert.equal(saServer.transport, "stdio");
  assert.ok(saServer.command[1].endsWith("source-mcp.mjs"));
  assert.ok(fs.existsSync(path.join(tmp, ".codex", "config.toml")));
  assert.ok(fs.existsSync(path.join(tmp, "AGENTS.md")));
  const mcpConfig = JSON.parse(fs.readFileSync(path.join(tmp, ".mcp.json"), "utf8"));
  assert.ok(mcpConfig.mcpServers["source-browser"].args[0].endsWith("source-mcp.mjs"));
  assert.ok(fs.existsSync(path.join(tmp, "packages", "skills", "generated", "deepseek-skills-pack.md")));
  assert.ok(results.length >= 5);
  const again = ensureRelativeSymlink(path.join(tmp, ".claude", "skills"), "../.agents/skills");
  assert.equal(again.status, "unchanged");
});
