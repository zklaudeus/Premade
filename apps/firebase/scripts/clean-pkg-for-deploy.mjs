/**
 * Predeploy helper: strips workspace:* references from package.json
 * so Cloud Build doesn't see pnpm workspace: protocol.
 *
 * Removes devDependencies entirely and strips any workspace:* deps
 * from dependencies (they're only needed at compile-time for types).
 *
 * Saves a backup as package.json.bak for postdeploy restore.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const pkgPath = join(root, "package.json");
const bakPath = join(root, "package.json.bak");

// 1. Backup original
copyFileSync(pkgPath, bakPath);

// 2. Read, strip devDependencies + workspace:* deps, write clean version
const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
pkg.devDependencies = undefined;

// Remove any workspace:* references from dependencies
if (pkg.dependencies) {
  for (const [name, version] of Object.entries(pkg.dependencies)) {
    if (typeof version === "string" && version.startsWith("workspace:")) {
      pkg.dependencies[name] = undefined;
      console.log(`  removed workspace dep: ${name}`);
    }
  }
}

writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

console.log("✔ package.json cleaned for deploy (workspace refs removed)");
