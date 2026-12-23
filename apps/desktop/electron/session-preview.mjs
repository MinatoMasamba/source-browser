import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function projectHTML(root, file) {
  if (!root || !file) return '';
  try {
    const base = fs.realpathSync(root);
    const target = fs.realpathSync(path.resolve(root, file));
    const rel = path.relative(base, target);
    if (path.isAbsolute(rel) || rel.startsWith('..') || !/\.html?$/i.test(target) || !fs.statSync(target).isFile()) return '';
    return pathToFileURL(target).href;
  } catch { return ''; }
}

// Never fall back to a server belonging to another conversation.
export function sessionPreview(session) {
  try {
    const url = new URL(session.preview_url || session.url);
    if (url.protocol === 'file:') {
      const file = projectHTML(session.project_root, fileURLToPath(url));
      return file ? file + url.search + url.hash : '';
    }
    if (session.preview_url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* missing or invalid locator */ }
  return '';
}
