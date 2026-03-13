/**
 * Postdeploy helper: restores the original package.json from backup.
 */
import { copyFileSync, existsSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const pkgPath = join(root, "package.json");
const bakPath = join(root, "package.json.bak");

if (existsSync(bakPath)) {
  copyFileSync(bakPath, pkgPath);
  unlinkSync(bakPath);
  console.log("✔ package.json restored from backup");
} else {
  console.warn("⚠ No package.json.bak found — nothing to restore");
}
