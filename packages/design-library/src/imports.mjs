import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

export function importLocalDesignResource({ resource, repoRoot, destRoot }) {
  if (!resource?.id) throw new Error("Ressource Design Library requise");
  if (!resource.importable) {
    throw new Error(`Import non autorisé pour ${resource.id} : source externe ou licence à vérifier`);
  }
  if (!resource.availableLocally || !resource.localPath) {
    throw new Error(`Aucun fichier local autorisé à importer pour ${resource.id}`);
  }
  if (!repoRoot || !destRoot) throw new Error("Répertoires source et destination requis");

  const sourceRoot = fs.realpathSync(path.resolve(repoRoot));
  const requestedSource = path.resolve(sourceRoot, resource.localPath);
  if (!isInside(sourceRoot, requestedSource)) {
    throw new Error(`Chemin local hors du dépôt refusé pour ${resource.id}`);
  }
  if (!fs.existsSync(requestedSource)) throw new Error(`Fichier local introuvable pour ${resource.id}`);
  const realSource = fs.realpathSync(requestedSource);
  if (!isInside(sourceRoot, realSource)) {
    throw new Error(`Lien local hors du dépôt refusé pour ${resource.id}`);
  }
  const stats = fs.statSync(realSource);
  if (!stats.isFile()) throw new Error(`Le chemin local de ${resource.id} n'est pas un fichier`);

  const safeId = resource.id.replace(/[^a-zA-Z0-9._-]/g, "_");
  const destinationDir = path.resolve(destRoot, safeId);
  fs.mkdirSync(destinationDir, { recursive: true });
  const destinationPath = path.join(destinationDir, path.basename(realSource));
  const content = fs.readFileSync(realSource);
  fs.writeFileSync(destinationPath, content);

  return {
    resourceId: resource.id,
    sourceUrl: resource.url ?? null,
    localPath: destinationPath,
    sourcePath: realSource,
    license: resource.license ?? "À vérifier",
    version: resource.version ?? null,
    fingerprint: crypto.createHash("sha256").update(content).digest("hex"),
    sizeBytes: content.byteLength,
    status: "imported",
  };
}

export function fingerprintFile(filePath) {
  const content = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(content).digest("hex");
}
