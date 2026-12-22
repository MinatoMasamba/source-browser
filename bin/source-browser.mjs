#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { compareVersions, parseVersion } from "../scripts/lib/version.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");
const PACKAGE_FILE = path.join(PACKAGE_ROOT, "package.json");
const UPDATE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const NPM_COMMAND = process.platform === "win32" ? "npm.cmd" : "npm";

function readPackage() {
  return JSON.parse(fs.readFileSync(PACKAGE_FILE, "utf8"));
}

function cacheFile() {
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
  return path.join(base, "source-browser", "update-check.json");
}

function readCache() {
  try {
    return JSON.parse(fs.readFileSync(cacheFile(), "utf8"));
  } catch {
    return null;
  }
}

function writeCache(value) {
  try {
    fs.mkdirSync(path.dirname(cacheFile()), { recursive: true });
    fs.writeFileSync(cacheFile(), JSON.stringify(value, null, 2));
  } catch {
    // Update checks must never block launching the app.
  }
}

function clearCache() {
  try {
    fs.rmSync(cacheFile(), { force: true });
  } catch {
    // ignore
  }
}

function git(args, { cwd = PACKAGE_ROOT, timeout = 8000 } = {}) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    timeout,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error || result.status !== 0) return null;
  return String(result.stdout ?? "").trim();
}

function gitRepoRoot() {
  return git(["rev-parse", "--show-toplevel"]);
}

function gitHasCommit(repoRoot) {
  return Boolean(git(["rev-parse", "--verify", "HEAD"], { cwd: repoRoot }));
}

function remoteBranch(repoRoot) {
  const upstream = git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"], { cwd: repoRoot });
  if (upstream) return upstream;
  const head = git(["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"], { cwd: repoRoot });
  if (head) return head;
  for (const candidate of ["origin/main", "origin/master"]) {
    if (git(["show-ref", "--verify", "--quiet", `refs/remotes/${candidate}`], { cwd: repoRoot }) !== null) {
      return candidate;
    }
  }
  return null;
}

function remotePackageVersion(repoRoot) {
  const branch = remoteBranch(repoRoot);
  if (!branch) return null;
  const raw = git(["show", `${branch}:package.json`], { cwd: repoRoot });
  if (!raw) return null;
  try {
    return JSON.parse(raw).version ?? null;
  } catch {
    return null;
  }
}

function latestTagVersion(repoRoot) {
  const raw = git(["tag", "--list", "v[0-9]*", "--sort=-v:refname"], { cwd: repoRoot });
  if (!raw) return null;
  for (const tag of raw.split(/\r?\n/)) {
    if (parseVersion(tag)) return tag.replace(/^v/, "");
  }
  return null;
}

function checkForUpdate({ force = false } = {}) {
  const pkg = readPackage();
  const currentVersion = pkg.version;
  const repoRoot = gitRepoRoot();
  if (!repoRoot) return { status: "no-git", currentVersion };
  if (!gitHasCommit(repoRoot)) return { status: "no-commit", currentVersion, repoRoot };
  const remote = git(["remote", "get-url", "origin"], { cwd: repoRoot });
  if (!remote) return { status: "no-remote", currentVersion, repoRoot };

  const cached = readCache();
  if (
    !force &&
    cached &&
    cached.currentVersion === currentVersion &&
    cached.repoRoot === repoRoot &&
    Date.now() - Number(cached.checkedAt ?? 0) < UPDATE_CACHE_TTL_MS
  ) {
    return { ...cached, cached: true };
  }

  const fetched = git(["fetch", "--quiet", "--tags", "origin"], { cwd: repoRoot, timeout: 15000 });
  if (fetched === null) return { status: "fetch-failed", currentVersion, repoRoot, remote };

  const latestVersion = remotePackageVersion(repoRoot) || latestTagVersion(repoRoot);
  if (!latestVersion) return { status: "no-version", currentVersion, repoRoot, remote };

  const result = {
    status: "ok",
    currentVersion,
    latestVersion,
    updateAvailable: compareVersions(latestVersion, currentVersion) > 0,
    repoRoot,
    remote,
    checkedAt: Date.now(),
  };
  writeCache(result);
  return result;
}

function runCommand(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: PACKAGE_ROOT,
    stdio: "inherit",
    env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: "true" },
    ...options,
  });
}

function applyUpdate(repoRoot) {
  const dirty = git(["status", "--porcelain"], { cwd: repoRoot, timeout: 8000 });
  if (dirty) {
    console.error("Mise à jour impossible : le dépôt contient des modifications locales.");
    console.error("Commitez ou remisez vos changements puis relancez `source-browser update`.");
    return false;
  }
  console.log("Mise à jour du dépôt Git…");
  const pull = spawnSync("git", ["pull", "--ff-only"], { cwd: repoRoot, stdio: "inherit" });
  if (pull.status !== 0) {
    console.error("Échec de `git pull --ff-only`.");
    return false;
  }
  console.log("Installation des dépendances…");
  const install = spawnSync(NPM_COMMAND, ["install"], { cwd: repoRoot, stdio: "inherit" });
  if (install.status !== 0) {
    console.error("Échec de `npm install`.");
    return false;
  }
  console.log("Construction de l'application…");
  const build = spawnSync(NPM_COMMAND, ["run", "build"], { cwd: repoRoot, stdio: "inherit" });
  if (build.status !== 0) {
    console.error("Échec de `npm run build`.");
    return false;
  }
  clearCache();
  console.log("Source Browser a été mis à jour.");
  return true;
}

async function askForUpdate(info) {
  if (info.status !== "ok") {
    if (info.status === "no-git") console.log("Aucun dépôt Git détecté.");
    else if (info.status === "no-commit") console.log("Le dépôt Git ne contient encore aucun commit.");
    else if (info.status === "no-remote") console.log("Aucun remote Git `origin` configuré.");
    else if (info.status === "fetch-failed") console.log("Impossible de contacter le remote Git.");
    else if (info.status === "no-version") console.log("Aucune version distante détectée.");
    return false;
  }
  if (!info.updateAvailable) {
    console.log(`Source Browser est à jour (v${info.currentVersion}).`);
    return false;
  }
  console.log(`Nouvelle version disponible : v${info.latestVersion} (actuelle : v${info.currentVersion}).`);
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.log("Lancez `source-browser update` pour installer la mise à jour.");
    return false;
  }
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await prompt.question("Mettre à jour maintenant ? [o/N] ");
    if (!/^(o|oui|y|yes)$/i.test(answer.trim())) return false;
  } finally {
    prompt.close();
  }
  return applyUpdate(info.repoRoot);
}

function electronBinary() {
  const candidates = [
    path.join(PACKAGE_ROOT, "node_modules", ".bin", process.platform === "win32" ? "electron.cmd" : "electron"),
    path.join(PACKAGE_ROOT, "apps", "desktop", "node_modules", ".bin", process.platform === "win32" ? "electron.cmd" : "electron"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function ensureBuild() {
  const dist = path.join(PACKAGE_ROOT, "apps", "desktop", "dist", "index.html");
  if (fs.existsSync(dist)) return true;
  console.log("Build de l'interface introuvable, construction…");
  const result = spawnSync(NPM_COMMAND, ["run", "build"], { cwd: PACKAGE_ROOT, stdio: "inherit" });
  return result.status === 0 && fs.existsSync(dist);
}

function launchApp(extraArgs) {
  if (!ensureBuild()) {
    console.error("Impossible de construire Source Browser. Lancez `npm install` puis réessayez.");
    process.exitCode = 1;
    return;
  }
  const electron = electronBinary();
  if (!electron) {
    console.error("Electron est introuvable. Lancez `npm install` dans le dossier Source Browser.");
    process.exitCode = 1;
    return;
  }
  const child = spawn(electron, ["apps/desktop", ...extraArgs], {
    cwd: PACKAGE_ROOT,
    stdio: "inherit",
    env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: "true" },
  });
  child.on("error", (error) => {
    console.error(`Impossible de lancer Source Browser : ${error.message}`);
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    process.exitCode = code ?? 0;
  });
}

function help() {
  console.log(`Source Browser v${readPackage().version}

Usage :
  source-browser                 Lance l'application
  source-browser open [args]     Lance l'application avec des arguments Electron
  source-browser check-update    Vérifie les mises à jour Git
  source-browser update          Installe la dernière version Git
  source-browser version         Affiche la version
  source-browser help            Affiche cette aide

Options :
  --no-update-check              Ne pas vérifier les mises à jour au lancement
  --force                        Force la vérification ou la mise à jour

Variables :
  SOURCE_BROWSER_SKIP_UPDATE_CHECK=1   Désactive la vérification automatique
  SOURCE_BROWSER_UPDATE_CHECK=0        Désactive la vérification automatique
`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--version") || args.includes("-v")) {
    console.log(readPackage().version);
    return;
  }
  if (args.includes("--help") || args.includes("-h")) {
    help();
    return;
  }

  let command = "open";
  if (args.length && !args[0].startsWith("-")) {
    command = args.shift();
  }
  const force = args.includes("--force") || args.includes("-f");
  const noUpdateCheck = args.includes("--no-update-check");
  const openArgs = args.filter((arg) => arg !== "--no-update-check" && arg !== "--force" && arg !== "-f");

  if (command === "help") {
    help();
    return;
  }
  if (command === "version") {
    console.log(readPackage().version);
    return;
  }
  if (command === "check-update") {
    const info = checkForUpdate({ force });
    if (info.status === "ok" && info.updateAvailable) {
      console.log(`Mise à jour disponible : v${info.latestVersion} (actuelle : v${info.currentVersion}).`);
    } else if (info.status === "ok") {
      console.log(`Source Browser est à jour (v${info.currentVersion}).`);
    } else {
      await askForUpdate(info);
    }
    return;
  }
  if (command === "update") {
    const info = checkForUpdate({ force: true });
    if (info.status !== "ok") {
      await askForUpdate(info);
      process.exitCode = 1;
      return;
    }
    if (!info.updateAvailable && !force) {
      console.log(`Source Browser est déjà à jour (v${info.currentVersion}).`);
      return;
    }
    process.exitCode = applyUpdate(info.repoRoot) ? 0 : 1;
    return;
  }
  if (command !== "open" && command !== "start") {
    console.error(`Commande inconnue : ${command}`);
    help();
    process.exitCode = 1;
    return;
  }

  const skipUpdateCheck =
    noUpdateCheck ||
    process.env.SOURCE_BROWSER_SKIP_UPDATE_CHECK === "1" ||
    process.env.SOURCE_BROWSER_UPDATE_CHECK === "0";
  if (!skipUpdateCheck && process.stdin.isTTY && process.stdout.isTTY) {
    const info = checkForUpdate();
    if (info.status === "ok" && info.updateAvailable) {
      await askForUpdate(info);
    }
  }
  launchApp(openArgs);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
