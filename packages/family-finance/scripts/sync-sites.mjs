import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const sites = [
  path.resolve(root, "../../websites/finance.alainhaddad.com/src/vendor/family-finance"),
  path.resolve(root, "../../websites/finance.liteweb.info/src/vendor/family-finance"),
];

for (const target of sites) {
  mkdirSync(target, { recursive: true });
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  cpSync(dist, target, { recursive: true });
  console.log(`synced ${target}`);
}
