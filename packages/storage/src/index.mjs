import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

function jsonSafe(value) {
  try {
    return JSON.stringify(value ?? null);
  } catch {
    return null;
  }
}

function parseJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function createStore(dbFile) {
  if (dbFile !== ":memory:") {
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  }
  const db = new DatabaseSync(dbFile);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      url TEXT,
      project_root TEXT,
      tab_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS selections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER,
      selector TEXT,
      tag TEXT,
      url TEXT,
      context_json TEXT NOT NULL,
      screenshot_path TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS edits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER,
      selector TEXT NOT NULL,
      property TEXT NOT NULL,
      value TEXT NOT NULL,
      source_file TEXT,
      applied INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS skill_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER,
      task TEXT NOT NULL,
      selected_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS agent_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER,
      agent TEXT,
      instruction TEXT NOT NULL,
      context_json TEXT,
      response TEXT,
      status TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS design_favorites (
      resource_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS design_collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS design_collection_items (
      collection_id INTEGER NOT NULL,
      resource_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (collection_id, resource_id)
    );
    CREATE TABLE IF NOT EXISTS design_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id TEXT,
      action TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS design_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id TEXT,
      source_url TEXT,
      local_path TEXT,
      license TEXT,
      version TEXT,
      fingerprint TEXT,
      size_bytes INTEGER,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS design_cache (
      cache_key TEXT PRIMARY KEY,
      value_json TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS widget_models (
      id TEXT PRIMARY KEY,
      name TEXT,
      family TEXT,
      widget_type TEXT,
      version INTEGER DEFAULT 1,
      json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS widget_instances (
      id TEXT PRIMARY KEY,
      model_id TEXT,
      name TEXT,
      json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS widget_presets (
      id TEXT PRIMARY KEY,
      name TEXT,
      kind TEXT,
      json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS widget_placements (
      id TEXT PRIMARY KEY,
      instance_id TEXT,
      model_id TEXT,
      status TEXT,
      json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS widget_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      payload_json TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const sessionColumns = new Set(db.prepare("PRAGMA table_info(sessions)").all().map((row) => row.name));
  for (const [column, type] of [["project_root", "TEXT"], ["tab_id", "TEXT"], ["preview_url", "TEXT"]]) {
    if (!sessionColumns.has(column)) db.exec(`ALTER TABLE sessions ADD COLUMN ${column} ${type}`);
  }

  const designImportColumns = new Set(
    db.prepare("PRAGMA table_info(design_imports)").all().map((row) => row.name),
  );
  for (const [column, type] of [
    ["license", "TEXT"],
    ["version", "TEXT"],
    ["fingerprint", "TEXT"],
    ["size_bytes", "INTEGER"],
  ]) {
    if (!designImportColumns.has(column)) db.exec(`ALTER TABLE design_imports ADD COLUMN ${column} ${type}`);
  }

  const now = () => new Date().toISOString();

  return {
    db,
    createSession({ title = "Session", url = "", projectRoot = null, tabId = null } = {}) {
      const ts = now();
      const info = db
        .prepare("INSERT INTO sessions (title, url, project_root, tab_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(title, url, projectRoot, tabId, ts, ts);
      return { id: Number(info.lastInsertRowid), title, url, projectRoot, tabId, createdAt: ts, updatedAt: ts };
    },
    updateSession(id, { title = undefined, url = undefined, projectRoot = undefined, tabId = undefined } = {}) {
      const ts = now();
      const current = db.prepare("SELECT * FROM sessions WHERE id = ?").get(id);
      if (!current) return null;
      const nextTitle = title !== undefined ? title : current.title;
      const nextUrl = url !== undefined ? url : current.url;
      const nextProject = projectRoot !== undefined ? projectRoot : current.project_root;
      const nextTab = tabId !== undefined ? tabId : current.tab_id;
      db.prepare("UPDATE sessions SET title = ?, url = ?, project_root = ?, tab_id = ?, updated_at = ? WHERE id = ?")
        .run(nextTitle, nextUrl, nextProject, nextTab, ts, id);
      return { id, title: nextTitle, url: nextUrl, projectRoot: nextProject, tabId: nextTab, updatedAt: ts };
    },
    getSession(id) {
      return db.prepare("SELECT * FROM sessions WHERE id = ?").get(id);
    },
    saveSessionPreview(id, projectRoot, url) {
      return db.prepare("UPDATE sessions SET preview_url = ? WHERE id = ? AND project_root = ?").run(url, id, projectRoot).changes === 1;
    },
    listSessions(limit = 50) {
      return db.prepare("SELECT * FROM sessions ORDER BY updated_at DESC LIMIT ?").all(limit);
    },
    addSelection({ sessionId = null, context, screenshotPath = null }) {
      const ts = now();
      const info = db
        .prepare(
          "INSERT INTO selections (session_id, selector, tag, url, context_json, screenshot_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(sessionId, context?.selector ?? null, context?.tag ?? null, context?.url ?? null, jsonSafe(context), screenshotPath, ts);
      if (sessionId) {
        db.prepare("UPDATE sessions SET updated_at = ? WHERE id = ?").run(ts, sessionId);
      }
      return { id: Number(info.lastInsertRowid), ...context, screenshotPath, createdAt: ts };
    },
    listSelections(sessionId = null, limit = 50) {
      const rows = sessionId
        ? db.prepare("SELECT * FROM selections WHERE session_id = ? ORDER BY id DESC LIMIT ?").all(sessionId, limit)
        : db.prepare("SELECT * FROM selections ORDER BY id DESC LIMIT ?").all(limit);
      return rows.map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        selector: row.selector,
        tag: row.tag,
        url: row.url,
        context: parseJson(row.context_json),
        screenshotPath: row.screenshot_path,
        createdAt: row.created_at,
      }));
    },
    latestSelection(sessionId = null) {
      return this.listSelections(sessionId, 1)[0] ?? null;
    },
    addEdit({ sessionId = null, selector, property, value, sourceFile = null, applied = true }) {
      const ts = now();
      const info = db
        .prepare(
          "INSERT INTO edits (session_id, selector, property, value, source_file, applied, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(sessionId, selector, property, value, sourceFile, applied ? 1 : 0, ts);
      return { id: Number(info.lastInsertRowid), sessionId, selector, property, value, sourceFile, applied, createdAt: ts };
    },
    listEdits(sessionId = null, limit = 100) {
      const rows = sessionId
        ? db.prepare("SELECT * FROM edits WHERE session_id = ? ORDER BY id DESC LIMIT ?").all(sessionId, limit)
        : db.prepare("SELECT * FROM edits ORDER BY id DESC LIMIT ?").all(limit);
      return rows.map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        selector: row.selector,
        property: row.property,
        value: row.value,
        sourceFile: row.source_file,
        applied: Boolean(row.applied),
        createdAt: row.created_at,
      }));
    },
    addSkillRun({ sessionId = null, task, selected }) {
      const ts = now();
      const info = db
        .prepare("INSERT INTO skill_runs (session_id, task, selected_json, created_at) VALUES (?, ?, ?, ?)")
        .run(sessionId, task, jsonSafe(selected), ts);
      return { id: Number(info.lastInsertRowid), sessionId, task, selected, createdAt: ts };
    },
    listSkillRuns(sessionId = null, limit = 50) {
      const rows = sessionId
        ? db.prepare("SELECT * FROM skill_runs WHERE session_id = ? ORDER BY id DESC LIMIT ?").all(sessionId, limit)
        : db.prepare("SELECT * FROM skill_runs ORDER BY id DESC LIMIT ?").all(limit);
      return rows.map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        task: row.task,
        selected: parseJson(row.selected_json),
        createdAt: row.created_at,
      }));
    },
    addAgentMessage({ sessionId = null, agent, instruction, context = null, response = null, status = "pending" }) {
      const ts = now();
      const info = db
        .prepare(
          "INSERT INTO agent_messages (session_id, agent, instruction, context_json, response, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(sessionId, agent, instruction, jsonSafe(context), response, status, ts);
      if (sessionId) db.prepare("UPDATE sessions SET updated_at = ? WHERE id = ?").run(ts, sessionId);
      return { id: Number(info.lastInsertRowid), sessionId, agent, instruction, context, response, status, createdAt: ts };
    },
    updateAgentMessage(id, { response, status }) {
      const ts = now();
      db.prepare("UPDATE agent_messages SET response = ?, status = ? WHERE id = ?").run(response, status, id);
      db.prepare("UPDATE sessions SET updated_at = ? WHERE id = (SELECT session_id FROM agent_messages WHERE id = ?)").run(ts, id);
    },
    listAgentConversations(limit = 30) {
      const rows = db
        .prepare(
          `SELECT s.id, s.title, s.url, s.project_root, s.tab_id, s.created_at, s.updated_at,
                  COUNT(m.id) AS message_count, MAX(m.created_at) AS last_message_at,
                  (SELECT instruction FROM agent_messages WHERE session_id = s.id ORDER BY id DESC LIMIT 1) AS last_instruction,
                  (SELECT response FROM agent_messages WHERE session_id = s.id ORDER BY id DESC LIMIT 1) AS last_response,
                  (SELECT agent FROM agent_messages WHERE session_id = s.id ORDER BY id DESC LIMIT 1) AS last_agent,
                  (SELECT status FROM agent_messages WHERE session_id = s.id ORDER BY id DESC LIMIT 1) AS last_status
           FROM sessions s JOIN agent_messages m ON m.session_id = s.id
           GROUP BY s.id
           ORDER BY MAX(m.created_at) DESC, MAX(m.id) DESC
           LIMIT ?`,
        )
        .all(Math.max(1, Math.min(Number(limit) || 30, 100)));
      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        url: row.url,
        projectRoot: row.project_root ?? null,
        tabId: row.tab_id ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messageCount: row.message_count,
        lastMessageAt: row.last_message_at,
        lastInstruction: row.last_instruction ?? "",
        lastResponse: row.last_response ?? "",
        lastAgent: row.last_agent ?? "generic",
        lastStatus: row.last_status ?? "pending",
      }));
    },
    listAgentMessages(sessionId = null, limit = 50) {
      const rows = sessionId
        ? db.prepare("SELECT * FROM agent_messages WHERE session_id = ? ORDER BY id DESC LIMIT ?").all(sessionId, limit)
        : db.prepare("SELECT * FROM agent_messages ORDER BY id DESC LIMIT ?").all(limit);
      return rows.map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        agent: row.agent,
        instruction: row.instruction,
        context: parseJson(row.context_json),
        response: row.response,
        status: row.status,
        createdAt: row.created_at,
      }));
    },
    listDesignFavorites() {
      return db.prepare("SELECT resource_id FROM design_favorites ORDER BY created_at DESC").all().map((row) => row.resource_id);
    },
    toggleDesignFavorite(resourceId) {
      const id = String(resourceId ?? "").trim();
      if (!id) throw new Error("Identifiant de ressource requis");
      const existing = db.prepare("SELECT resource_id FROM design_favorites WHERE resource_id = ?").get(id);
      if (existing) {
        db.prepare("DELETE FROM design_favorites WHERE resource_id = ?").run(id);
        return { resourceId: id, favorited: false };
      }
      db.prepare("INSERT INTO design_favorites (resource_id, created_at) VALUES (?, ?)").run(id, now());
      return { resourceId: id, favorited: true };
    },
    createDesignCollection({ name, description = "" }) {
      const label = String(name ?? "").trim();
      if (!label) throw new Error("Nom de collection requis");
      const ts = now();
      const info = db
        .prepare("INSERT INTO design_collections (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)")
        .run(label, String(description ?? "").trim(), ts, ts);
      return { id: Number(info.lastInsertRowid), name: label, description: String(description ?? "").trim(), itemCount: 0, createdAt: ts, updatedAt: ts };
    },
    listDesignCollections() {
      return db
        .prepare(
          `SELECT c.*, (SELECT COUNT(*) FROM design_collection_items i WHERE i.collection_id = c.id) AS item_count
           FROM design_collections c ORDER BY c.updated_at DESC, c.id DESC`,
        )
        .all()
        .map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description ?? "",
          itemCount: Number(row.item_count ?? 0),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
    },
    addDesignCollectionItem(collectionId, resourceId) {
      const collection = db.prepare("SELECT id FROM design_collections WHERE id = ?").get(Number(collectionId));
      if (!collection) throw new Error("Collection introuvable");
      const resource = String(resourceId ?? "").trim();
      if (!resource) throw new Error("Identifiant de ressource requis");
      const ts = now();
      db.prepare("INSERT OR IGNORE INTO design_collection_items (collection_id, resource_id, created_at) VALUES (?, ?, ?)").run(collection.id, resource, ts);
      db.prepare("UPDATE design_collections SET updated_at = ? WHERE id = ?").run(ts, collection.id);
      return { ok: true, collectionId: collection.id, resourceId: resource };
    },
    removeDesignCollectionItem(collectionId, resourceId) {
      const ts = now();
      const info = db
        .prepare("DELETE FROM design_collection_items WHERE collection_id = ? AND resource_id = ?")
        .run(Number(collectionId), String(resourceId ?? "").trim());
      if (Number(info.changes) > 0) {
        db.prepare("UPDATE design_collections SET updated_at = ? WHERE id = ?").run(ts, Number(collectionId));
      }
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    listDesignCollectionItems(collectionId) {
      return db
        .prepare("SELECT resource_id FROM design_collection_items WHERE collection_id = ? ORDER BY created_at ASC")
        .all(Number(collectionId))
        .map((row) => row.resource_id);
    },
    deleteDesignCollection(collectionId) {
      db.prepare("DELETE FROM design_collection_items WHERE collection_id = ?").run(Number(collectionId));
      const info = db.prepare("DELETE FROM design_collections WHERE id = ?").run(Number(collectionId));
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    addDesignHistory({ resourceId = null, action, metadata = null }) {
      const label = String(action ?? "").trim();
      if (!label) throw new Error("Action Design Library requise");
      const ts = now();
      const info = db
        .prepare("INSERT INTO design_history (resource_id, action, metadata_json, created_at) VALUES (?, ?, ?, ?)")
        .run(resourceId ?? null, label, jsonSafe(metadata), ts);
      return { id: Number(info.lastInsertRowid), resourceId: resourceId ?? null, action: label, metadata, createdAt: ts };
    },
    listDesignHistory(limit = 30) {
      const safeLimit = Math.max(1, Math.min(Number(limit) || 30, 200));
      return db
        .prepare("SELECT * FROM design_history ORDER BY id DESC LIMIT ?")
        .all(safeLimit)
        .map((row) => ({
          id: row.id,
          resourceId: row.resource_id,
          action: row.action,
          metadata: parseJson(row.metadata_json),
          createdAt: row.created_at,
        }));
    },
    addDesignImport({
      resourceId = null,
      sourceUrl = null,
      localPath = null,
      license = null,
      version = null,
      fingerprint = null,
      sizeBytes = null,
      status = "recorded",
    }) {
      const ts = now();
      const info = db
        .prepare(
          "INSERT INTO design_imports (resource_id, source_url, local_path, license, version, fingerprint, size_bytes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          resourceId ?? null,
          sourceUrl ?? null,
          localPath ?? null,
          license ?? null,
          version ?? null,
          fingerprint ?? null,
          sizeBytes ?? null,
          String(status || "recorded"),
          ts,
        );
      return {
        id: Number(info.lastInsertRowid),
        resourceId: resourceId ?? null,
        sourceUrl: sourceUrl ?? null,
        localPath: localPath ?? null,
        license: license ?? null,
        version: version ?? null,
        fingerprint: fingerprint ?? null,
        sizeBytes: sizeBytes ?? null,
        status: String(status || "recorded"),
        createdAt: ts,
      };
    },
    listDesignImports(limit = 20) {
      const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 100));
      return db
        .prepare("SELECT * FROM design_imports ORDER BY id DESC LIMIT ?")
        .all(safeLimit)
        .map((row) => ({
          id: row.id,
          resourceId: row.resource_id,
          sourceUrl: row.source_url,
          localPath: row.local_path,
          license: row.license,
          version: row.version,
          fingerprint: row.fingerprint,
          sizeBytes: row.size_bytes,
          status: row.status,
          createdAt: row.created_at,
        }));
    },
    setDesignCache(key, value) {
      const cacheKey = String(key ?? "").trim();
      if (!cacheKey) throw new Error("Clé de cache requise");
      const ts = now();
      db.prepare(
        "INSERT INTO design_cache (cache_key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
      ).run(cacheKey, jsonSafe(value), ts);
      return { key: cacheKey, value, updatedAt: ts };
    },
    getDesignCache(key) {
      const row = db.prepare("SELECT * FROM design_cache WHERE cache_key = ?").get(String(key ?? ""));
      if (!row) return null;
      return { key: row.cache_key, value: parseJson(row.value_json), updatedAt: row.updated_at };
    },

    listWidgetModels() {
      return db
        .prepare("SELECT json FROM widget_models ORDER BY created_at ASC")
        .all()
        .map((row) => parseJson(row.json))
        .filter(Boolean);
    },
    saveWidgetModel(model) {
      const ts = model.updatedAt || now();
      db.prepare(
        "INSERT INTO widget_models (id, name, family, widget_type, version, json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, family = excluded.family, widget_type = excluded.widget_type, version = excluded.version, json = excluded.json, updated_at = excluded.updated_at",
      ).run(
        String(model.id),
        model.name ?? null,
        model.family ?? null,
        model.widgetType ?? null,
        Number(model.version) || 1,
        jsonSafe(model),
        model.createdAt || ts,
        ts,
      );
      return model;
    },
    deleteWidgetModel(modelId) {
      const info = db.prepare("DELETE FROM widget_models WHERE id = ?").run(String(modelId));
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    listWidgetInstances() {
      return db
        .prepare("SELECT json FROM widget_instances ORDER BY created_at ASC")
        .all()
        .map((row) => parseJson(row.json))
        .filter(Boolean);
    },
    saveWidgetInstance(instance) {
      if (!instance?.id) return instance;
      const ts = instance.updatedAt || now();
      db.prepare(
        "INSERT INTO widget_instances (id, model_id, name, json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET model_id = excluded.model_id, name = excluded.name, json = excluded.json, updated_at = excluded.updated_at",
      ).run(
        String(instance.id),
        instance.modelId ?? null,
        instance.name ?? null,
        jsonSafe(instance),
        instance.createdAt || ts,
        ts,
      );
      return instance;
    },
    deleteWidgetInstance(instanceId) {
      const info = db.prepare("DELETE FROM widget_instances WHERE id = ?").run(String(instanceId));
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    listWidgetPresets() {
      return db
        .prepare("SELECT json FROM widget_presets ORDER BY created_at ASC")
        .all()
        .map((row) => parseJson(row.json))
        .filter(Boolean);
    },
    saveWidgetPreset(preset) {
      const ts = preset.updatedAt || now();
      db.prepare(
        "INSERT INTO widget_presets (id, name, kind, json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, json = excluded.json, updated_at = excluded.updated_at",
      ).run(
        String(preset.id),
        preset.name ?? null,
        preset.kind ?? null,
        jsonSafe(preset),
        preset.createdAt || ts,
        ts,
      );
      return preset;
    },
    deleteWidgetPreset(presetId) {
      const info = db.prepare("DELETE FROM widget_presets WHERE id = ?").run(String(presetId));
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    listWidgetPlacements() {
      return db
        .prepare("SELECT json FROM widget_placements ORDER BY created_at ASC")
        .all()
        .map((row) => parseJson(row.json))
        .filter(Boolean);
    },
    saveWidgetPlacement(placement) {
      if (!placement?.id) return placement;
      const ts = placement.updatedAt || now();
      db.prepare(
        "INSERT INTO widget_placements (id, instance_id, model_id, status, json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET instance_id = excluded.instance_id, model_id = excluded.model_id, status = excluded.status, json = excluded.json, updated_at = excluded.updated_at",
      ).run(
        String(placement.id),
        placement.instanceId ?? null,
        placement.modelId ?? null,
        placement.status ?? null,
        jsonSafe(placement),
        placement.createdAt || ts,
        ts,
      );
      return placement;
    },
    deleteWidgetPlacement(placementId) {
      const info = db.prepare("DELETE FROM widget_placements WHERE id = ?").run(String(placementId));
      return { ok: true, removed: Number(info.changes) > 0 };
    },
    addWidgetHistory({ action, payload = null }) {
      const label = String(action ?? "").trim();
      if (!label) throw new Error("Action Widget Factory requise");
      const ts = now();
      const info = db
        .prepare("INSERT INTO widget_history (action, payload_json, created_at) VALUES (?, ?, ?)")
        .run(label, jsonSafe(payload), ts);
      return { id: Number(info.lastInsertRowid), action: label, payload, createdAt: ts };
    },
    listWidgetHistory(limit = 100) {
      const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 500));
      return db
        .prepare("SELECT * FROM widget_history ORDER BY id DESC LIMIT ?")
        .all(safeLimit)
        .map((row) => ({
          id: row.id,
          action: row.action,
          payload: parseJson(row.payload_json),
          createdAt: row.created_at,
        }));
    },
    close() {
      db.close();
    },
  };
}
