import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { discoverSkills, readSkillFile } from "./frontmatter.mjs";
import { validateSkill } from "./validate.mjs";

function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else if (entry.isFile()) out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out.sort();
}

function splitList(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildManifest(skillsDir, { repoRoot = path.resolve(skillsDir, "../..") } = {}) {
  const skills = discoverSkills(skillsDir).map(({ id, dir, file }) => {
    const { content, data } = readSkillFile(file);
    const validation = validateSkill(dir);
    const metadata = data.metadata && typeof data.metadata === "object" ? data.metadata : {};
    const files = listFiles(dir).map((relative) => ({
      path: relative,
      sha256: crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, relative))).digest("hex"),
    }));
    return {
      id,
      name: data.name ?? id,
      description: data.description ?? "",
      version: metadata.version ?? "1.0.0",
      category: metadata.category ?? "general",
      tags: splitList(metadata.tags),
      triggers: splitList(metadata.triggers),
      modes: splitList(metadata.modes),
      frameworks: splitList(metadata.frameworks),
      agents: splitList(metadata.agents),
      path: path.relative(repoRoot, file).split(path.sep).join("/"),
      dir: path.relative(repoRoot, dir).split(path.sep).join("/"),
      sha256: crypto.createHash("sha256").update(content).digest("hex"),
      files,
      valid: validation.valid,
    };
  });

  return {
    schemaVersion: "1.0",
    standard: "https://agentskills.io/specification",
    generatedAt: new Date().toISOString(),
    skillsDir: path.relative(repoRoot, skillsDir).split(path.sep).join("/"),
    count: skills.length,
    skills,
  };
}

export function writeManifest(manifest, outFile) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(manifest, null, 2)}\n`);
  return outFile;
}
