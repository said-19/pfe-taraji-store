/**
 * Suppression robuste de `.next` (ou sous-dossier) sur Windows.
 * Utilise fs.rmSync (récursif) avec retries — évite ENOTEMPTY/EPERM de rmdir seul.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const relativeTarget = process.argv[2] ?? ".next";
const target = path.resolve(frontendRoot, relativeTarget);

function sleep(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    /* spin */
  }
}

function removeWithRetries(dir, maxAttempts = 15) {
  if (!fs.existsSync(dir)) return;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      fs.rmSync(dir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
      return;
    } catch (err) {
      const code = err && typeof err === "object" && "code" in err ? err.code : "";
      if (code === "ENOENT") return;
      if (attempt === maxAttempts - 1) throw err;
      sleep(Math.min(80 * 2 ** attempt, 1200));
    }
  }
}

removeWithRetries(target);
