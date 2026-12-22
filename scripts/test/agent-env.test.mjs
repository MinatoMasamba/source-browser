import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { augmentProcessPath, findExecutable, mergePathValues, parseSaAgentModelsOutput, resolveSaAgentBinary } from "../../apps/desktop/electron/agent-env.mjs";

test("mergePathValues conserve l'ordre et supprime les doublons", () => {
  assert.equal(mergePathValues("/a:/b", "/b:/c", "", "/a:/d"), "/a:/b:/c:/d");
});

test("augmentProcessPath ajoute les dossiers utilisateur et le PATH du shell interactif", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "sb-agent-env-"));
  try {
    const opencodeBin = path.join(home, ".opencode", "bin");
    const npmBin = path.join(home, ".npm-global", "bin");
    const customBin = path.join(home, "custom-bin");
    fs.mkdirSync(opencodeBin, { recursive: true });
    fs.mkdirSync(npmBin, { recursive: true });
    fs.mkdirSync(customBin, { recursive: true });
    const env = { PATH: "/usr/bin:/bin" };
    const result = augmentProcessPath({ env, home, interactivePath: `${customBin}:/usr/bin` });
    const entries = result.split(path.delimiter);
    assert.equal(entries[0], opencodeBin);
    assert.ok(entries.includes(npmBin));
    assert.ok(entries.includes(customBin));
    assert.ok(entries.includes("/usr/bin"));
    assert.equal(entries.filter((entry) => entry === "/usr/bin").length, 1);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("findExecutable détecte un binaire exécutable dans le PATH", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-agent-bin-"));
  try {
    const fake = path.join(dir, "gemini");
    fs.writeFileSync(fake, "#!/bin/sh\nexit 0\n");
    fs.chmodSync(fake, 0o755);
    assert.equal(findExecutable("gemini", { env: { PATH: `${dir}${path.delimiter}/usr/bin` } }), fake);
    assert.equal(findExecutable("commande-absente", { env: { PATH: dir } }), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("resolveSaAgentBinary trouve SA_agent via env, PATH ou dossier local", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-sa-agent-"));
  try {
    const local = path.join(root, "sa-agent");
    fs.writeFileSync(local, "#!/bin/sh\nexit 0\n");
    fs.chmodSync(local, 0o755);
    assert.equal(resolveSaAgentBinary({ env: { SA_AGENT_BIN: local, PATH: "" }, home: root }), local);
    assert.equal(resolveSaAgentBinary({ env: { PATH: root }, home: path.join(root, "empty") }), local);
    assert.equal(resolveSaAgentBinary({ env: { PATH: "" }, home: path.join(root, "empty"), extraDirs: [root] }), local);
    assert.equal(resolveSaAgentBinary({ env: { PATH: "" }, home: path.join(root, "empty") }), null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("parseSaAgentModelsOutput extrait les modèles sans les titres ni le pied de page", () => {
  const output = `Modèles disponibles

groq (1 clé(s))
  ● openai/gpt-oss-120b
    openai/gpt-oss-20b
    llama-3.3-70b-versatile

gemini (3 clé(s))
    gemini-4-neon

  /model <id> pour sélectionner · /provider <nom> pour forcer
`;
  assert.deepEqual(parseSaAgentModelsOutput(output), [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "llama-3.3-70b-versatile",
    "gemini-4-neon",
  ]);
});
