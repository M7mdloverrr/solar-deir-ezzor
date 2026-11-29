// Verifies that every literal t("key") used in src exists in the dictionaries.
import fs from "node:fs";
import path from "node:path";
const keys = new Set();
for (const f of ["src/i18n/dict.ts", "src/i18n/admin.ts"]) for (const m of fs.readFileSync(f, "utf8").matchAll(/^\s*"([^"]+)":\s*\[/gm)) keys.add(m[1]);
const missing = new Map();
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx?|mts)$/.test(e.name)) for (const m of fs.readFileSync(p, "utf8").matchAll(/\bt\(\s*"([^"$]+)"/g)) if (!keys.has(m[1])) missing.set(m[1], p);
  }
}
walk("src");
for (const [k, f] of missing) console.log(`missing: ${k}  (${f})`);
process.exit(missing.size ? 1 : 0);
