/**
 * Démarre Next en dev après nettoyage Windows-safe de `.next/dev/types`.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function runNode(script, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd: frontendRoot,
      stdio: "inherit",
      shell: false,
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${script} exited with ${code}`));
    });
  });
}

await runNode(path.join("scripts", "apply-next-windows-fix.mjs"));
await runNode(path.join("scripts", "clean-next.mjs"), [".next/dev/types"]);

const nextBin = path.join(frontendRoot, "node_modules", "next", "dist", "bin", "next");
const nextArgs = ["dev", "--webpack", ...process.argv.slice(2)];
const child = spawn(process.execPath, [nextBin, ...nextArgs], {
  cwd: frontendRoot,
  stdio: "inherit",
});

child.on("exit", (code) => process.exit(code ?? 0));
