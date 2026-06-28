/**
 * Correctifs Windows pour Next.js 16 (ENOTEMPTY sur `.next/dev/types`).
 * Idempotent — relancé par predev / postinstall.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextRoot = path.join(frontendRoot, "node_modules", "next", "dist");

function patchFile(relativePath, replacements) {
  const filePath = path.join(nextRoot, relativePath);
  if (!fs.existsSync(filePath)) return;

  let content = fs.readFileSync(filePath, "utf8");
  let changed = false;

  for (const [from, to] of replacements) {
    if (content.includes(to)) continue;
    if (!content.includes(from)) {
      console.warn(`[next-windows-fix] Pattern not found in ${relativePath}`);
      continue;
    }
    content = content.replace(from, to);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, content);
    console.log(`[next-windows-fix] Patched ${relativePath}`);
  }
}

// Ne pas supprimer `types/` au démarrage (race avec la génération routes.d.ts).
patchFile("server/dev/hot-reloader-webpack.js", [
  [
    "recursiveDeleteSyncWithAsyncRetries)((0, _path.join)(this.dir, this.config.distDir), /^(cache|lock)/)",
    "recursiveDeleteSyncWithAsyncRetries)((0, _path.join)(this.dir, this.config.distDir), /^(cache|lock|types)/)",
  ],
]);
patchFile("esm/server/dev/hot-reloader-webpack.js", [
  [
    "recursiveDeleteSyncWithAsyncRetries(join(this.dir, this.config.distDir), /^(cache|lock)/)",
    "recursiveDeleteSyncWithAsyncRetries(join(this.dir, this.config.distDir), /^(cache|lock|types)/)",
  ],
]);

// rmdir → rmSync récursif (plus fiable sur Windows).
const rmdirFrom = `        if (isDir) {
            _nodefs.rmdirSync(p);
        } else {
            _nodefs.unlinkSync(p);
        }`;
const rmdirTo = `        if (isDir) {
            _nodefs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
        } else {
            _nodefs.unlinkSync(p);
        }`;

patchFile("lib/recursive-delete.js", [[rmdirFrom, rmdirTo]]);

const esmRmdirFrom = `        if (isDir) {
            fs.rmdirSync(p);
        } else {
            fs.unlinkSync(p);
        }`;
const esmRmdirTo = `        if (isDir) {
            fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
        } else {
            fs.unlinkSync(p);
        }`;

patchFile("esm/lib/recursive-delete.js", [[esmRmdirFrom, esmRmdirTo]]);
