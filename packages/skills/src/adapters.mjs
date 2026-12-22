import fs from "node:fs";
import path from "node:path";

export function ensureRelativeSymlink(linkPath, target) {
  const parent = path.dirname(linkPath);
  fs.mkdirSync(parent, { recursive: true });
  try {
    const stat = fs.lstatSync(linkPath);
    if (stat.isSymbolicLink()) {
      const current = fs.readlinkSync(linkPath);
      if (current === target) return { path: linkPath, status: "unchanged" };
      fs.unlinkSync(linkPath);
      fs.symlinkSync(target, linkPath, "dir");
      return { path: linkPath, status: "updated" };
    }
    return { path: linkPath, status: "skipped-existing-directory" };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    fs.symlinkSync(target, linkPath, "dir");
    return { path: linkPath, status: "created" };
  }
}

export function renderAgentsFile(manifest) {
  const lines = manifest.skills
    .map(
      (skill) =>
        `| \`${skill.id}\` | ${skill.category} | ${skill.description.slice(0, 120).replaceAll("|", "\\|")}${skill.description.length > 120 ? "…" : ""} |`,
    )
    .join("\n");

  return `# Source Browser — instructions agents

Ce dépôt contient un socle de compétences génériques compatible avec SA_agent, OpenCode, Claude Code, Codex, DeepSeek et tout agent respectant la spécification Agent Skills (https://agentskills.io/specification).

## Emplacement canonique

- Compétences : \`.agents/skills/<id>/SKILL.md\`
- Manifeste : \`packages/skills/generated/skills.index.json\`
- Sélection automatique : \`npx source-skills select --task "..." --mode inspect --framework react\`

## Règles multi-agents

1. Charger d'abord les métadonnées du manifeste, puis le \`SKILL.md\` des seules compétences pertinentes.
2. Ne pas dépendre du nom d'un outil propre à un agent : utiliser l'équivalent disponible.
3. Les compétences d'audit et de lecture ne modifient jamais le projet.
4. Après une modification de fichiers, charger \`git-diff-review\` et une compétence de vérification.
5. Ne jamais committer, pousser ou exposer de secrets sans demande explicite.

## Compétences disponibles (${manifest.count})

| Compétence | Catégorie | Description |
| --- | --- | --- |
${lines}
`;
}

export function renderDeepseekPack(manifest) {
  const entries = manifest.skills
    .map(
      (skill) =>
        `- **${skill.id}** (${skill.category}, v${skill.version}) — ${skill.description}\n  - déclencheurs : ${skill.triggers.join(", ")}\n  - modes : ${skill.modes.join(", ")}\n  - fichier : ${skill.path}`,
    )
    .join("\n");
  return `# Pack compétences pour modèles génériques (DeepSeek, API, LLM)

Injecter l'index ci-dessous dans le prompt système, puis charger le contenu complet de \`SKILL.md\` uniquement pour les compétences sélectionnées par :
\`source-skills select --task "<instruction>" --json\`.

${entries}
`;
}

export function syncAdapters(repoRoot, manifest, { opcodedConfig } = {}) {
  const results = [];
  results.push({ target: ".claude/skills", ...ensureRelativeSymlink(path.join(repoRoot, ".claude", "skills"), "../.agents/skills") });
  results.push({ target: ".codex/skills", ...ensureRelativeSymlink(path.join(repoRoot, ".codex", "skills"), "../.agents/skills") });
  results.push({ target: "skills", ...ensureRelativeSymlink(path.join(repoRoot, "skills"), ".agents/skills") });

  const mcpBin = path.join(path.resolve(repoRoot), "packages", "mcp-server", "bin", "source-mcp.mjs");
  const opencodeConfig = opcodedConfig ?? {
    $schema: "https://opencode.ai/config.json",
    skills: { paths: ["./.agents/skills"] },
    mcp: {
      "source-browser": {
        type: "local",
        command: ["node", mcpBin],
        enabled: true,
      },
    },
  };
  const opencodePath = path.join(repoRoot, ".opencode", "opencode.jsonc");
  fs.mkdirSync(path.dirname(opencodePath), { recursive: true });
  fs.writeFileSync(opencodePath, `${JSON.stringify(opencodeConfig, null, 2)}\n`);
  results.push({ target: ".opencode/opencode.jsonc", status: "written" });

  const claudeMcp = {
    mcpServers: {
      "source-browser": {
        command: "node",
        args: [mcpBin],
        env: { SOURCE_BROWSER_WS_URL: "ws://127.0.0.1:4317" },
      },
    },
  };
  fs.writeFileSync(path.join(repoRoot, ".mcp.json"), `${JSON.stringify(claudeMcp, null, 2)}\n`);
  results.push({ target: ".mcp.json", status: "written" });

  let saAgentMcp = { servers: [] };
  try {
    const existing = JSON.parse(fs.readFileSync(path.join(repoRoot, "mcp.json"), "utf8"));
    if (existing && Array.isArray(existing.servers)) saAgentMcp = { servers: existing.servers };
  } catch {
    // absent or invalid: regenerate a minimal valid SA_agent config
  }
  saAgentMcp.servers = [
    ...saAgentMcp.servers.filter((server) => server?.name !== "source-browser"),
    {
      name: "source-browser",
      transport: "stdio",
      command: ["node", mcpBin],
      enabled: true,
      timeout_sec: 60,
    },
  ];
  fs.writeFileSync(path.join(repoRoot, "mcp.json"), `${JSON.stringify(saAgentMcp, null, 2)}\n`);
  results.push({ target: "mcp.json", status: "written" });

  const codexConfig = `# Source Browser MCP (Codex)\n[mcp_servers.source-browser]\ncommand = "node"\nargs = [${JSON.stringify(mcpBin)}]\nenv = { SOURCE_BROWSER_WS_URL = "ws://127.0.0.1:4317" }\n`;
  fs.mkdirSync(path.join(repoRoot, ".codex"), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, ".codex", "config.toml"), codexConfig);
  results.push({ target: ".codex/config.toml", status: "written" });

  const agents = renderAgentsFile(manifest);
  fs.writeFileSync(path.join(repoRoot, "AGENTS.md"), agents);
  fs.writeFileSync(path.join(repoRoot, ".codex", "AGENTS.md"), agents);
  results.push({ target: "AGENTS.md", status: "written" });
  results.push({ target: ".codex/AGENTS.md", status: "written" });

  const deepseekPath = path.join(repoRoot, "packages", "skills", "generated", "deepseek-skills-pack.md");
  fs.mkdirSync(path.dirname(deepseekPath), { recursive: true });
  fs.writeFileSync(deepseekPath, renderDeepseekPack(manifest));
  results.push({ target: "packages/skills/generated/deepseek-skills-pack.md", status: "written" });

  return results;
}
