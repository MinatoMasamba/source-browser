#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildManifest,
  createSelectQuery,
  readManifest,
  rebuild,
  selectSkills,
  syncAdapters,
  validateSkillsDir,
  writeManifest,
} from "../src/index.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SKILLS_DIR = path.join(REPO_ROOT, ".agents", "skills");
const MANIFEST_PATH = path.join(REPO_ROOT, "packages", "skills", "generated", "skills.index.json");

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = {};
  const positional = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      if (key === "json" || key === "boolean") {
        const next = rest[i + 1];
        if (next && !next.startsWith("--")) {
          options[key] = next;
          i += 1;
        } else {
          options[key] = true;
        }
      } else {
        options[key] = rest[i + 1];
        i += 1;
      }
    } else {
      positional.push(arg);
    }
  }
  return { command, options, positional };
}

function loadOrBuildManifest() {
  if (fs.existsSync(MANIFEST_PATH)) return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const manifest = buildManifest(SKILLS_DIR, { repoRoot: REPO_ROOT });
  writeManifest(manifest, MANIFEST_PATH);
  return manifest;
}

function printJson(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function main() {
  const { command = "help", options, positional } = parseArgs(process.argv.slice(2));

  if (command === "list") {
    const manifest = loadOrBuildManifest();
    if (options.json) return printJson(manifest);
    for (const skill of manifest.skills) {
      process.stdout.write(`${skill.id}\t${skill.category}\tv${skill.version}\t${skill.description.slice(0, 90)}\n`);
    }
    process.stdout.write(`\n${manifest.count} compétences\n`);
    return;
  }

  if (command === "validate") {
    const report = validateSkillsDir(SKILLS_DIR);
    if (options.json) printJson(report);
    else {
      for (const result of report.results) {
        const status = result.valid ? "OK" : "ERREUR";
        process.stdout.write(`${status}\t${result.id}\n`);
        for (const warning of result.warnings) process.stdout.write(`  avertissement: ${warning}\n`);
        for (const error of result.errors) process.stdout.write(`  erreur: ${error}\n`);
      }
      process.stdout.write(`\n${report.count} compétences, ${report.valid ? "toutes valides" : "erreurs détectées"}\n`);
    }
    if (!report.valid) process.exitCode = 1;
    return;
  }

  if (command === "build") {
    const { manifest, out } = rebuild();
    if (options.json) printJson({ out, count: manifest.count });
    else process.stdout.write(`Manifeste écrit: ${path.relative(REPO_ROOT, out)} (${manifest.count} compétences)\n`);
    return;
  }

  if (command === "sync") {
    const manifest = rebuild().manifest;
    const results = syncAdapters(REPO_ROOT, manifest);
    if (options.json) printJson(results);
    else for (const result of results) process.stdout.write(`${result.status}\t${result.target}\n`);
    return;
  }

  if (command === "select") {
    const task = options.task ?? positional.join(" ");
    if (!task) {
      process.stderr.write("Usage: source-skills select --task \"...\" [--mode inspect] [--framework react] [--agent opencode] [--limit 5] [--json]\n");
      process.exitCode = 2;
      return;
    }
    const manifest = loadOrBuildManifest();
    const query = createSelectQuery({
      task,
      mode: options.mode,
      framework: options.framework,
      agent: options.agent,
      files: options.files,
      selection: Boolean(options.selection),
      hasDiff: Boolean(options["has-diff"]),
      url: options.url,
    });
    const result = selectSkills(manifest, query, {
      limit: options.limit ? Number(options.limit) : undefined,
    });
    if (options.json) return printJson(result);
    for (const entry of result.selected) {
      process.stdout.write(`${entry.score.toFixed(2)}\t${entry.skill}\t${entry.reasons.join("; ")}\n`);
    }
    process.stdout.write(`\n${result.nextAction}\n`);
    return;
  }

  if (command === "show") {
    const id = positional[0] ?? options.id;
    const manifest = loadOrBuildManifest();
    const skill = manifest.skills.find((entry) => entry.id === id);
    if (!skill) {
      process.stderr.write(`Compétence introuvable: ${id}\n`);
      process.exitCode = 1;
      return;
    }
    process.stdout.write(fs.readFileSync(path.join(REPO_ROOT, skill.path), "utf8"));
    return;
  }

  if (command === "catalog") {
    const manifest = loadOrBuildManifest();
    const baseUrl = options["base-url"] ?? "http://127.0.0.1:4317/skills";
    printJson({
      skills: manifest.skills.map((skill) => ({
        name: skill.id,
        version: skill.version,
        files: skill.files.map((file) => `${skill.id}/${file.path}`),
        entry: `${skill.id}/SKILL.md`,
        url: `${baseUrl}/${skill.id}/SKILL.md`,
      })),
    });
    return;
  }

  process.stdout.write(`source-skills — socle de compétences génériques Source Browser

Usage:
  source-skills list [--json]
  source-skills validate [--json]
  source-skills build [--json]
  source-skills sync [--json]
  source-skills show <skill-id>
  source-skills select --task "<instruction>" [--mode inspect] [--framework react] [--agent opencode] [--json]
  source-skills catalog [--base-url http://127.0.0.1:4317/skills]
`);
}

main();
