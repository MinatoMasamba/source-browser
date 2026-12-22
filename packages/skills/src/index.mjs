import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildManifest, writeManifest } from "./manifest.mjs";
import { validateSkillsDir } from "./validate.mjs";
import { createSelectQuery, selectSkills } from "./select.mjs";
import { ensureRelativeSymlink, syncAdapters } from "./adapters.mjs";

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_ROOT = path.resolve(PACKAGE_ROOT, "..", "..");
export const SKILLS_DIR = path.join(REPO_ROOT, ".agents", "skills");
export const MANIFEST_PATH = path.join(PACKAGE_ROOT, "generated", "skills.index.json");

export function readManifest(file = MANIFEST_PATH) {
  if (!fs.existsSync(file)) {
    const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
    writeManifest(manifest, file);
    return manifest;
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function getSkillContent(skillId, { repoRoot = REPO_ROOT } = {}) {
  const manifest = readManifest();
  const skill = manifest.skills.find((entry) => entry.id === skillId);
  if (!skill) return null;
  const file = path.join(repoRoot, skill.path);
  return { ...skill, content: fs.readFileSync(file, "utf8") };
}

export function rebuild({ repoRoot = REPO_ROOT, skillsDir = path.join(repoRoot, ".agents", "skills") } = {}) {
  const manifest = buildManifest(skillsDir, { repoRoot });
  const out = path.join(repoRoot, "packages", "skills", "generated", "skills.index.json");
  writeManifest(manifest, out);
  return { manifest, out };
}

export { buildManifest, writeManifest, validateSkillsDir, selectSkills, createSelectQuery, syncAdapters, ensureRelativeSymlink };
