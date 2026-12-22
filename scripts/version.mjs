#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bumpVersion } from "./lib/version.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ROOT_PACKAGE_FILE = path.join(ROOT, "package.json");
const NPM_COMMAND = process.platform === "win32" ? "npm.cmd" : "npm";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function workspacePackageFiles(rootPackage) {
  const files = [];
  for (const pattern of rootPackage.workspaces ?? []) {
    if (!pattern.endsWith("/*")) continue;
    const directory = path.join(ROOT, pattern.slice(0, -2));
    if (!fs.existsSync(directory)) continue;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(directory, entry.name, "package.json");
      if (fs.existsSync(file)) files.push(file);
    }
  }
  return files;
}

function updateInternalDependencies(pkg, oldVersion, nextVersion) {
  let changed = false;
  for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
    const dependencies = pkg[field];
    if (!dependencies || typeof dependencies !== "object") continue;
    for (const [name, value] of Object.entries(dependencies)) {
      if (!name.startsWith("@source-browser/")) continue;
      if (value === oldVersion || value === `^${oldVersion}` || value === `~${oldVersion}`) {
        const prefix = value.startsWith("^") ? "^" : value.startsWith("~") ? "~" : "";
        dependencies[name] = `${prefix}${nextVersion}`;
        changed = true;
      }
    }
  }
  return changed;
}

function updateServerInfo(nextVersion) {
  const file = path.join(ROOT, "packages", "mcp-server", "src", "mcp.mjs");
  if (!fs.existsSync(file)) return false;
  const source = fs.readFileSync(file, "utf8");
  const next = source.replace(
    /export const SERVER_INFO = \{ name: "source-browser", version: "[^"]+" \};/,
    `export const SERVER_INFO = { name: "source-browser", version: "${nextVersion}" };`,
  );
  if (next === source) return false;
  fs.writeFileSync(file, next);
  return true;
}

const releaseType = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!["patch", "minor", "major"].includes(releaseType)) {
  console.error("Usage : node scripts/version.mjs <patch|minor|major> [--dry-run]");
  process.exit(1);
}

const rootPackage = readJson(ROOT_PACKAGE_FILE);
const oldVersion = rootPackage.version;
const nextVersion = bumpVersion(oldVersion, releaseType);
const changes = [];

function applyChange(file, pkg) {
  if (pkg.version === oldVersion) {
    pkg.version = nextVersion;
    changes.push(`${path.relative(ROOT, file)}: ${oldVersion} → ${nextVersion}`);
  }
  if (updateInternalDependencies(pkg, oldVersion, nextVersion)) {
    changes.push(`${path.relative(ROOT, file)}: dépendances @source-browser mises à jour`);
  }
  if (!dryRun) writeJson(file, pkg);
}

applyChange(ROOT_PACKAGE_FILE, rootPackage);
for (const file of workspacePackageFiles(rootPackage)) {
  const pkg = readJson(file);
  if (pkg.name === "@source-browser/skills") continue;
  applyChange(file, pkg);
}

if (!dryRun) {
  if (updateServerInfo(nextVersion)) {
    changes.push(`packages/mcp-server/src/mcp.mjs: SERVER_INFO → ${nextVersion}`);
  }
  const lock = spawnSync(NPM_COMMAND, ["install", "--package-lock-only", "--ignore-scripts"], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (lock.status !== 0) {
    console.error("Attention : impossible de synchroniser package-lock.json.");
  }
}

console.log(`Version ${oldVersion} → ${nextVersion}${dryRun ? " (simulation)" : ""}`);
for (const change of changes) console.log(`- ${change}`);
if (!dryRun) {
  console.log("");
  console.log("Pour publier la version sur Git :");
  console.log(`  git add package.json package-lock.json apps packages`);
  console.log(`  git commit -m "chore(release): v${nextVersion}"`);
  console.log(`  git tag v${nextVersion}`);
  console.log("  git push && git push --tags");
}
