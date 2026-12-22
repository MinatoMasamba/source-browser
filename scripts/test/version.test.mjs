import test from "node:test";
import assert from "node:assert/strict";
import { bumpVersion, compareVersions, parseVersion } from "../lib/version.mjs";

test("parse et compare des versions sémantiques", () => {
  assert.deepEqual(parseVersion("v1.2.3"), {
    major: 1,
    minor: 2,
    patch: 3,
    prerelease: "",
    version: "1.2.3",
  });
  assert.equal(compareVersions("0.1.0", "0.2.0"), -1);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
  assert.equal(compareVersions("1.0.0", "1.0.0-beta.1"), 1);
  assert.equal(compareVersions("1.0.0-beta.2", "1.0.0-beta.10"), -1);
});

test("incrémente patch, minor et major", () => {
  assert.equal(bumpVersion("0.1.9", "patch"), "0.1.10");
  assert.equal(bumpVersion("0.1.9", "minor"), "0.2.0");
  assert.equal(bumpVersion("0.1.9", "major"), "1.0.0");
  assert.throws(() => bumpVersion("0.1.0", "build"), /Type de version inconnu/);
});
