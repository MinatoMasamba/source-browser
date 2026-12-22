import fs from "node:fs";
import path from "node:path";

export function parseFrontmatter(content) {
  if (!content.startsWith("---")) {
    return { data: {}, body: content, errors: ["Frontmatter YAML manquant"] };
  }
  const end = content.indexOf("\n---", 3);
  if (end === -1) {
    return { data: {}, body: content, errors: ["Frontmatter YAML non fermé"] };
  }
  const raw = content.slice(3, end).trim();
  const body = content.slice(end + 4).replace(/^\r?\n/, "");
  const data = {};
  const errors = [];
  let currentMapKey = null;

  for (const rawLine of raw.split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const indent = rawLine.match(/^ */)[0].length;
    const line = rawLine.trim();
    if (indent >= 2 && currentMapKey) {
      const idx = line.indexOf(":");
      if (idx === -1) {
        errors.push(`Ligne YAML invalide: ${line}`);
        continue;
      }
      data[currentMapKey][line.slice(0, idx).trim()] = unquote(line.slice(idx + 1).trim());
      continue;
    }
    const idx = line.indexOf(":");
    if (idx === -1) {
      errors.push(`Ligne YAML invalide: ${line}`);
      continue;
    }
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (value === "") {
      data[key] = {};
      currentMapKey = key;
    } else {
      data[key] = unquote(value);
      currentMapKey = null;
    }
  }
  return { data, body, errors };
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function readSkillFile(skillFile) {
  const content = fs.readFileSync(skillFile, "utf8");
  return { content, ...parseFrontmatter(content) };
}

export function discoverSkills(skillsDir) {
  if (!fs.existsSync(skillsDir)) return [];
  return fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      id: entry.name,
      dir: path.join(skillsDir, entry.name),
      file: path.join(skillsDir, entry.name, "SKILL.md"),
    }))
    .filter((skill) => fs.existsSync(skill.file))
    .sort((a, b) => a.id.localeCompare(b.id));
}
