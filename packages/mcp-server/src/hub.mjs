import { WebSocketServer } from "ws";

export class SelectionHub {
  constructor({ port = 4317, host = "127.0.0.1", handler = null } = {}) {
    this.port = port;
    this.host = host;
    this.handler = handler;
    this.wss = null;
    this.clients = new Set();
    this.latestSelection = null;
    this.actualPort = port;
  }

  setHandler(handler) {
    this.handler = handler;
  }

  async start() {
    if (this.wss) return this.actualPort;
    await new Promise((resolve, reject) => {
      const wss = new WebSocketServer({ port: this.port, host: this.host });
      this.wss = wss;
      wss.once("listening", () => {
        const address = wss.address();
        this.actualPort = typeof address === "object" && address ? address.port : this.port;
        resolve();
      });
      wss.once("error", reject);
      wss.on("connection", (socket) => this.#onConnection(socket));
    });
    return this.actualPort;
  }

  #onConnection(socket) {
    this.clients.add(socket);
    socket.on("close", () => this.clients.delete(socket));
    socket.on("error", () => this.clients.delete(socket));
    socket.on("message", async (raw) => {
      let message;
      try {
        message = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (message.type === "ping") {
        this.#send(socket, { type: "pong", id: message.id, timestamp: message.timestamp });
        return;
      }
      if (message.type === "selection") {
        this.setSelection(message.payload);
        return;
      }
      if (message.type === "request") {
        const { id, action, payload } = message;
        if (!this.handler) {
          this.#send(socket, { type: "response", id, ok: false, error: "Aucun gestionnaire connecté" });
          return;
        }
        try {
          const result = await this.handler(action, payload ?? {}, socket);
          this.#send(socket, { type: "response", id, ok: true, result: result ?? null });
        } catch (error) {
          this.#send(socket, { type: "response", id, ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      }
    });
  }

  #send(socket, message) {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  setSelection(selection) {
    this.latestSelection = selection ?? null;
    this.broadcast({ type: "event", event: "selection", payload: this.latestSelection });
  }

  broadcast(message) {
    const serialized = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.readyState === client.OPEN) client.send(serialized);
    }
  }

  async close() {
    for (const client of this.clients) {
      try {
        client.close();
      } catch {
        // ignore
      }
    }
    this.clients.clear();
    if (this.wss) {
      await new Promise((resolve) => this.wss.close(resolve));
      this.wss = null;
    }
  }
}
