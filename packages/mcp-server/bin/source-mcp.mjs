#!/usr/bin/env node
import readline from "node:readline";
import { DesktopBridge } from "../src/bridge.mjs";
import { createMcpHandler } from "../src/mcp.mjs";
import { createTools } from "../src/tools.mjs";

const bridge = new DesktopBridge({
  url: process.env.SOURCE_BROWSER_WS_URL || "ws://127.0.0.1:4317",
  timeoutMs: Number(process.env.SOURCE_BROWSER_TIMEOUT_MS || 8000),
});
const tools = createTools({ bridge });
const handle = createMcpHandler({ toolRegistry: tools });

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch (error) {
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: `JSON invalide: ${error.message}` } })}\n`,
    );
    return;
  }
  try {
    const response = await handle(message);
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
  } catch (error) {
    if (message.id !== undefined && message.id !== null) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: message.id, error: { code: -32603, message: String(error?.message ?? error) } })}\n`,
      );
    }
  }
});

rl.on("close", () => {
  bridge.close();
  process.exit(0);
});

process.on("SIGINT", () => {
  bridge.close();
  process.exit(0);
});
