import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/index.mjs";

test("stocke sessions, sélections, éditions et compétences dans SQLite", () => {
  const store = createStore(":memory:");
  const session = store.createSession({ title: "Test", url: "http://localhost:8000/" });
  assert.equal(session.id, 1);

  store.addSelection({
    sessionId: session.id,
    context: { selector: "button.pay", tag: "button", url: "http://localhost:8000/", dimensions: { width: 100, height: 40 } },
  });
  const latest = store.latestSelection(session.id);
  assert.equal(latest.selector, "button.pay");
  assert.equal(latest.context.dimensions.height, 40);

  store.addEdit({ sessionId: session.id, selector: "button.pay", property: "height", value: "40px" });
  const edits = store.listEdits(session.id);
  assert.equal(edits[0].property, "height");
  assert.equal(edits[0].applied, true);

  store.addSkillRun({ sessionId: session.id, task: "audit accessibilité", selected: ["accessibility-audit"] });
  const runs = store.listSkillRuns(session.id);
  assert.deepEqual(runs[0].selected, ["accessibility-audit"]);

  const message = store.addAgentMessage({ sessionId: session.id, agent: "opencode", instruction: "test" });
  store.updateAgentMessage(message.id, { response: "ok", status: "done" });
  assert.equal(store.listAgentMessages(session.id)[0].status, "done");
  const emptySession = store.createSession({ title: "Vide", url: "", projectRoot: "/tmp/project-b", tabId: "tab-b" });
  assert.equal(emptySession.projectRoot, "/tmp/project-b");
  assert.equal(emptySession.tabId, "tab-b");
  const conversations = store.listAgentConversations(10);
  assert.equal(conversations.length, 1);
  assert.equal(conversations[0].id, session.id);
  assert.equal(conversations[0].messageCount, 1);
  assert.equal(conversations[0].lastInstruction, "test");
  assert.equal(conversations[0].lastResponse, "ok");
  assert.equal(conversations[0].lastStatus, "done");
  assert.ok(!conversations.some((entry) => entry.id === emptySession.id));
  assert.equal(store.listSessions(10).find((entry) => entry.id === emptySession.id).project_root, "/tmp/project-b");

  store.close();
});

test("stocke favoris, collections, historique et cache Design Library", () => {
  const store = createStore(":memory:");
  assert.equal(store.toggleDesignFavorite("component-kpi-card").favorited, true);
  assert.deepEqual(store.listDesignFavorites(), ["component-kpi-card"]);
  assert.equal(store.toggleDesignFavorite("component-kpi-card").favorited, false);
  assert.deepEqual(store.listDesignFavorites(), []);

  const collection = store.createDesignCollection({ name: "Landing SaaS", description: "Références marketing" });
  assert.equal(collection.name, "Landing SaaS");
  store.addDesignCollectionItem(collection.id, "maquette-ai-landing");
  store.addDesignCollectionItem(collection.id, "maquette-mobile-banking");
  store.addDesignCollectionItem(collection.id, "maquette-ai-landing");
  assert.deepEqual(store.listDesignCollectionItems(collection.id).sort(), ["maquette-ai-landing", "maquette-mobile-banking"]);
  assert.equal(store.listDesignCollections()[0].itemCount, 2);
  assert.equal(store.removeDesignCollectionItem(collection.id, "maquette-mobile-banking").removed, true);
  assert.deepEqual(store.listDesignCollectionItems(collection.id), ["maquette-ai-landing"]);
  assert.throws(() => store.addDesignCollectionItem(999, "maquette-ai-landing"), /Collection introuvable/);

  const entry = store.addDesignHistory({ resourceId: "maquette-ai-landing", action: "prompt", metadata: { count: 1 } });
  assert.equal(entry.action, "prompt");
  assert.equal(store.listDesignHistory(5)[0].metadata.count, 1);
  store.addDesignImport({ resourceId: "maquette-ai-landing", sourceUrl: "https://saaslandingpage.com", status: "recorded" });
  assert.equal(store.listDesignImports()[0].status, "recorded");
  store.addDesignImport({
    resourceId: "skill-impeccable",
    sourceUrl: null,
    localPath: "/tmp/import/SKILL.md",
    license: "Local",
    version: "2026.12",
    fingerprint: "a".repeat(64),
    sizeBytes: 128,
    status: "imported",
  });
  const latestImport = store.listDesignImports()[0];
  assert.equal(latestImport.resourceId, "skill-impeccable");
  assert.equal(latestImport.license, "Local");
  assert.equal(latestImport.version, "2026.12");
  assert.equal(latestImport.fingerprint, "a".repeat(64));
  assert.equal(latestImport.sizeBytes, 128);
  assert.equal(latestImport.status, "imported");
  store.setDesignCache("catalog:version", { count: 42 });
  assert.deepEqual(store.getDesignCache("catalog:version").value, { count: 42 });
  assert.equal(store.getDesignCache("missing"), null);
  store.deleteDesignCollection(collection.id);
  assert.equal(store.listDesignCollections().length, 0);
  store.close();
});
