import WebSocket from "ws";

export class DesktopBridge {
  constructor({ url = "ws://127.0.0.1:4317", timeoutMs = 8000 } = {}) {
    this.url = url;
    this.timeoutMs = timeoutMs;
    this.socket = null;
    this.pending = new Map();
    this.latestSelection = null;
    this.nextId = 1;
    this.connectPromise = null;
    this.eventHandlers = new Map();
  }

  on(event, handler) {
    const set = this.eventHandlers.get(event) ?? new Set();
    set.add(handler);
    this.eventHandlers.set(event, set);
    return () => set.delete(handler);
  }

  get connected() {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
  }

  async connect() {
    if (this.connected) return this;
    if (this.connectPromise) return this.connectPromise;
    this.connectPromise = new Promise((resolve, reject) => {
      const socket = new WebSocket(this.url);
      const timer = setTimeout(() => {
        try {
          socket.terminate();
        } catch {
          // ignore
        }
        this.connectPromise = null;
        reject(new Error(`Connexion à Source Browser impossible (${this.url})`));
      }, this.timeoutMs);
      socket.once("open", () => {
        clearTimeout(timer);
        this.socket = socket;
        this.connectPromise = null;
        resolve(this);
      });
      socket.on("message", (raw) => this.#onMessage(raw));
      socket.on("close", () => {
        this.socket = null;
        this.#rejectAll(new Error("Connexion Source Browser fermée"));
      });
      socket.on("error", (error) => {
        clearTimeout(timer);
        this.connectPromise = null;
        reject(error);
      });
    });
    return this.connectPromise;
  }

  #onMessage(raw) {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (message.type === "response" && this.pending.has(message.id)) {
      const entry = this.pending.get(message.id);
      this.pending.delete(message.id);
      clearTimeout(entry.timer);
      if (message.ok) entry.resolve(message.result);
      else entry.reject(new Error(message.error || "Erreur Source Browser"));
      return;
    }
    if (message.type === "event") {
      if (message.event === "selection") {
        this.latestSelection = message.payload ?? null;
      }
      for (const handler of this.eventHandlers.get(message.event) ?? []) {
        try {
          handler(message.payload);
        } catch {
          // ignore handler errors
        }
      }
    }
  }

  #rejectAll(error) {
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    this.pending.clear();
  }

  async request(action, payload = {}, timeoutMs = this.timeoutMs) {
    try {
      await this.connect();
    } catch (error) {
      return Promise.reject(new Error(`Source Browser non connecté : ${error.message}`));
    }
    return new Promise((resolve, reject) => {
      const id = this.nextId;
      this.nextId += 1;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Délai dépassé pour l'action ${action}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ type: "request", id, action, payload }));
    });
  }

  async notifySelection(selection) {
    try {
      await this.connect();
      this.latestSelection = selection;
      this.socket.send(JSON.stringify({ type: "selection", payload: selection }));
    } catch {
      this.latestSelection = selection;
    }
  }

  close() {
    this.#rejectAll(new Error("Bridge fermé"));
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // ignore
      }
      this.socket = null;
    }
  }
}
