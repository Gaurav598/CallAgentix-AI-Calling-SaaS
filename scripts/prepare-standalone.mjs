import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const standalone = join(root, ".next/standalone");
mkdirSync(join(standalone, ".next"), { recursive: true });
for (const [source, target] of [
  [".next/static", ".next/static"],
  ["public", "public"],
]) {
  rmSync(join(standalone, target), { recursive: true, force: true });
  cpSync(join(root, source), join(standalone, target), { recursive: true });
}
console.log("Standalone assets prepared");
