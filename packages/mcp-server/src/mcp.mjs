export const SERVER_INFO = { name: "source-browser", version: "0.1.0" };

export function createMcpHandler({ toolRegistry, serverInfo = SERVER_INFO }) {
  return async function handle(message) {
    if (!message || typeof message !== "object") return null;
    const { id, method, params } = message;
    const isNotification = id === undefined || id === null;

    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    const fail = (code, messageText) => ({ jsonrpc: "2.0", id, error: { code, message: messageText } });

    if (typeof method !== "string") return isNotification ? null : fail(-32600, "Requête invalide");

    if (method.startsWith("notifications/")) return null;

    if (method === "initialize") {
      return ok({
        protocolVersion: params?.protocolVersion ?? "2024-11-05",
        capabilities: { tools: { listChanged: false } },
        serverInfo,
        instructions:
          "Source Browser expose le navigateur actif (navigation, capture d'écran, DOM, évaluation, clics/saisies), l'inspecteur visuel multi-sélection (context et elements), l'environnement de travail du projet, les tests/git et les compétences génériques. Appelle capabilities_list pour obtenir l'inventaire complet, puis utilise skills_select et skills_load avant d'agir.",
      });
    }

    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: toolRegistry.list() });

    if (method === "tools/call") {
      const name = params?.name;
      const args = params?.arguments ?? {};
      try {
        const result = await toolRegistry.call(name, args);
        return ok({
          content: [
            {
              type: "text",
              text: typeof result === "string" ? result : JSON.stringify(result, null, 2),
            },
          ],
          isError: false,
        });
      } catch (error) {
        return ok({
          content: [
            {
              type: "text",
              text: JSON.stringify({ error: error instanceof Error ? error.message : String(error) }, null, 2),
            },
          ],
          isError: true,
        });
      }
    }

    if (isNotification) return null;
    return fail(-32601, `Méthode inconnue: ${method}`);
  };
}
