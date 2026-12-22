import fs from "node:fs";
import path from "node:path";
import { discoverSkills, readSkillFile } from "./frontmatter.mjs";

export const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_NAME = 64;
export const MAX_DESCRIPTION = 1024;
export const MAX_COMPATIBILITY = 500;
export const MAX_BODY_LINES = 500;

export function validateSkill(skillDir) {
  const errors = [];
  const warnings = [];
  const skillFile = path.join(skillDir, "SKILL.md");
  const dirName = path.basename(skillDir);

  if (!fs.existsSync(skillFile)) {
    return { id: dirName, valid: false, errors: ["SKILL.md manquant"], warnings, data: {} };
  }

  const { data, body, errors: parseErrors } = readSkillFile(skillFile);
  errors.push(...parseErrors);

  const name = data.name;
  if (!name) errors.push("Champ 'name' obligatoire manquant");
  else {
    if (name !== dirName) errors.push(`'name' (${name}) doit correspondre au dossier (${dirName})`);
    if (!NAME_PATTERN.test(name)) errors.push("'name' doit être en kebab-case minuscule");
    if (name.length > MAX_NAME) errors.push(`'name' dépasse ${MAX_NAME} caractères`);
  }

  const description = data.description;
  if (!description) errors.push("Champ 'description' obligatoire manquant");
  else {
    if (typeof description !== "string" || !description.trim()) errors.push("'description' vide");
    if (description.length > MAX_DESCRIPTION) errors.push(`'description' dépasse ${MAX_DESCRIPTION} caractères`);
    else if (description.length < 40) warnings.push("'description' courte : ajouter des mots-clés de déclenchement");
  }

  if (data.compatibility && String(data.compatibility).length > MAX_COMPATIBILITY) {
    errors.push(`'compatibility' dépasse ${MAX_COMPATIBILITY} caractères`);
  }

  if (data.metadata !== undefined) {
    if (typeof data.metadata !== "object" || data.metadata === null || Array.isArray(data.metadata)) {
      errors.push("'metadata' doit être une carte clé/valeur");
    } else {
      for (const [key, value] of Object.entries(data.metadata)) {
        if (typeof value !== "string") errors.push(`metadata.${key} doit être une chaîne`);
      }
    }
  }

  if (data["allowed-tools"] !== undefined && typeof data["allowed-tools"] !== "string") {
    errors.push("'allowed-tools' doit être une chaîne");
  }

  if (!body.trim()) errors.push("Corps Markdown vide");
  const bodyLines = body.split(/\r?\n/);
  if (bodyLines.length > MAX_BODY_LINES) {
    warnings.push(`Corps de ${bodyLines.length} lignes (> ${MAX_BODY_LINES}) : déplacer les détails dans references/`);
  }

  const links = [...body.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1].trim());
  for (const link of links) {
    if (/^[a-z]+:\/\//i.test(link) || link.startsWith("#") || link.startsWith("mailto:")) continue;
    if (path.isAbsolute(link)) {
      errors.push(`Lien absolu interdit dans SKILL.md: ${link}`);
      continue;
    }
    const target = path.join(skillDir, link.split("#")[0]);
    if (!fs.existsSync(target)) warnings.push(`Lien relatif introuvable: ${link}`);
  }

  const absolutePathPattern = /(?:^|[\s`'"(])\/(?:home|Users|tmp|var|etc|opt|mnt|srv)\/[^\s`'")]+/g;
  const absoluteMatches = body.match(absolutePathPattern);
  if (absoluteMatches) warnings.push(`Chemins absolus détectés: ${absoluteMatches.join(", ")}`);

  return { id: dirName, valid: errors.length === 0, errors, warnings, data };
}

export function validateSkillsDir(skillsDir) {
  const discovered = discoverSkills(skillsDir);
  const results = discovered.map((skill) => validateSkill(skill.dir));
  const ids = new Set(discovered.map((skill) => skill.id));
  return {
    valid: results.every((result) => result.valid),
    count: results.length,
    results,
    ids: [...ids],
  };
}
