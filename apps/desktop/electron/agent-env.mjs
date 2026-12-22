import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

export function mergePathValues(...values) {
  const seen = new Set();
  const entries = [];
  for (const value of values) {
    if (!value || typeof value !== "string") continue;
    for (const entry of value.split(path.delimiter)) {
      if (!entry || seen.has(entry)) continue;
      seen.add(entry);
      entries.push(entry);
    }
  }
  return entries.join(path.delimiter);
}

export function knownUserBinDirs(home = os.homedir()) {
  return [
    path.join(home, ".opencode", "bin"),
    path.join(home, ".npm-global", "bin"),
    path.join(home, ".local", "bin"),
    path.join(home, ".claude", "local"),
    path.join(home, ".bun", "bin"),
    path.join(home, ".cargo", "bin"),
    path.join(home, ".local", "share", "pnpm"),
    path.join(home, "bin"),
  ];
}

export function readInteractiveShellPath({ home = os.homedir(), env = process.env, timeoutMs = 3000 } = {}) {
  if (process.platform === "win32") return "";
  const shell = env.SHELL && fs.existsSync(env.SHELL) ? env.SHELL : "/bin/bash";
  const result = spawnSync(
    shell,
    ["-ic", 'printf "\\n__SB_USER_PATH__%s__SB_USER_PATH_END__\\n" "$PATH"'],
    {
      env: { ...env, HOME: home },
      encoding: "utf8",
      timeout: timeoutMs,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  if (result.error || result.status !== 0) return "";
  const match = String(result.stdout ?? "").match(/__SB_USER_PATH__(.*?)__SB_USER_PATH_END__/s);
  return match ? match[1].trim() : "";
}

export function augmentProcessPath({ env = process.env, home = os.homedir(), interactivePath } = {}) {
  const shellPath = interactivePath ?? readInteractiveShellPath({ home, env });
  const dirs = knownUserBinDirs(home).filter((dir) => fs.existsSync(dir));
  env.PATH = mergePathValues(dirs.join(path.delimiter), env.PATH, shellPath);
  return env.PATH;
}

function isExecutableFile(file) {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

export function resolveSaAgentBinary({ env = process.env, home = os.homedir(), extraDirs = [] } = {}) {
  const explicit = String(env.SA_AGENT_BIN ?? "").trim();
  if (explicit && isExecutableFile(explicit)) return explicit;
  const inPath = findExecutable("sa-agent", { env });
  if (inPath) return inPath;
  for (const dir of [...extraDirs, ...knownUserBinDirs(home)]) {
    if (!dir) continue;
    const candidate = path.join(dir, "sa-agent");
    if (isExecutableFile(candidate)) return candidate;
  }
  return null;
}

export function parseSaAgentModelsOutput(output) {
  const models = [];
  const seen = new Set();
  for (const raw of String(output ?? "").split(/\r?\n/)) {
    const match = raw.match(/^\s{2,}(?:●\s+)?([A-Za-z0-9][A-Za-z0-9._/-]*)\s*$/);
    if (!match) continue;
    const model = match[1];
    if (seen.has(model)) continue;
    seen.add(model);
    models.push(model);
  }
  return models;
}

export function findExecutable(command, { env = process.env, platform = process.platform } = {}) {
  if (!command) return null;
  const pathValue = env.PATH ?? "";
  const extensions = platform === "win32"
    ? (env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";").filter(Boolean)
    : [""];
  for (const dir of pathValue.split(path.delimiter)) {
    if (!dir) continue;
    for (const extension of extensions) {
      const candidate = path.join(dir, `${command}${extension}`);
      try {
        fs.accessSync(candidate, fs.constants.X_OK);
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // continue searching
      }
    }
  }
  return null;
}
