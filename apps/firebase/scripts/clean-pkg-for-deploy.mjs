/**
 * Predeploy helper: strips devDependencies from package.json
 * so Cloud Build doesn't see file:/workspace: references.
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

// 2. Read, strip devDependencies, write clean version
const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
delete pkg.devDependencies;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

console.log("✔ package.json cleaned for deploy (devDependencies removed)");
