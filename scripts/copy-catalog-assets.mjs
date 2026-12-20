/**
 * Copy the read-only catalog packs into public/__catalog so Cloudflare static
 * assets can serve them to the Worker. Filenames are decoded (`%3A` -> `:`)
 * because the asset server resolves URL paths after decoding.
 *
 * These files include answer keys. Runtime middleware must 404 /__catalog.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "seed", "catalog");
const DEST = path.join(ROOT, "public", "__catalog");

function decodeTree(dir) {
  for (const name of readdirSync(dir)) {
    const from = path.join(dir, name);
    const decoded = decodeURIComponent(name);
    const to = decoded === name ? from : path.join(dir, decoded);
    if (to !== from) renameSync(from, to);
    if (statSync(to).isDirectory()) decodeTree(to);
  }
}

export function copyCatalogAssets() {
  if (!existsSync(SRC)) {
    console.warn("catalog assets skipped: seed/catalog is missing");
    return;
  }
  rmSync(DEST, { recursive: true, force: true });
  mkdirSync(path.dirname(DEST), { recursive: true });
  cpSync(SRC, DEST, { recursive: true });
  decodeTree(DEST);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  copyCatalogAssets();
  console.log("copied catalog packs to public/__catalog");
}
