import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(__dirname, "..");

const server = await createServer({ root: desktopRoot, server: { port: 5199, strictPort: true } });
await server.listen();
server.printUrls();
const url = server.resolvedUrls?.local?.[0] ?? "http://localhost:5199/";

const electronBinary = path.resolve(desktopRoot, "..", "..", "node_modules", ".bin", "electron");
const child = spawn(electronBinary, ["."], {
  cwd: desktopRoot,
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
  stdio: "inherit",
});

child.on("close", async (code) => {
  await server.close();
  process.exit(code ?? 0);
});

process.on("SIGINT", async () => {
  child.kill("SIGTERM");
  await server.close();
  process.exit(0);
});
