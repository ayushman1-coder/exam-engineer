/**
 * Materialize figure/option images into public/assets for build/start.
 *
 * Prefer the tracked, inspectable tree at seed/assets-critical/ (plain image
 * files). Optional local tarballs (assets.tar.gz / assets-repair.tar.gz) may
 * overlay for full local packs — never ship opaque archives in publish.
 *
 * Refuses path traversal, absolute paths, non-image extensions, and any
 * symlink / hardlink members.
 */
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSET_ROOT = path.join(ROOT, "public");
const ASSETS_DIR = path.join(ASSET_ROOT, "assets");
const ASSETS_CRITICAL_DIR = path.join(ROOT, "seed", "assets-critical");
const ASSETS_TAR = path.join(ROOT, "seed", "assets.tar.gz");
const ASSETS_REPAIR_TAR = path.join(ROOT, "seed", "assets-repair.tar.gz");
const ALLOWED_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]);

/** Ensure public/assets is a real directory (never a cross-repo symlink). */
function ensureRealAssetsDir({ reset = false } = {}) {
  mkdirSync(ASSET_ROOT, { recursive: true });
  if (existsSync(ASSETS_DIR)) {
    const st = lstatSync(ASSETS_DIR);
    if (st.isSymbolicLink() || reset) {
      console.log(
        st.isSymbolicLink()
          ? "extract-assets: replacing public/assets symlink with a real directory"
          : "extract-assets: resetting public/assets",
      );
      rmSync(ASSETS_DIR, { recursive: true, force: true });
    }
  }
  mkdirSync(ASSETS_DIR, { recursive: true });
}

function removeSymlinksRecursive(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = lstatSync(p);
    if (st.isSymbolicLink()) {
      unlinkSync(p);
      continue;
    }
    if (st.isDirectory()) removeSymlinksRecursive(p);
  }
}

function assertSafeRelPath(rel, label) {
  const normalized = rel.replace(/\\/g, "/").replace(/^\.?\//, "");
  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized.split("/").includes("..") ||
    normalized.includes("\0")
  ) {
    throw new Error(`${label}: refused unsafe path ${rel}`);
  }
  const ext = path.extname(normalized).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error(`${label}: refused non-image path ${rel}`);
  }
  return normalized;
}

/** Copy inspectable seed/assets-critical/** → public/assets/** */
function copyCriticalTree({ force = true } = {}) {
  if (!existsSync(ASSETS_CRITICAL_DIR)) {
    console.log("extract-assets: skip missing seed/assets-critical/");
    return false;
  }
  ensureRealAssetsDir({ reset: force });
  let count = 0;
  function walk(dir, relBase) {
    for (const name of readdirSync(dir)) {
      const src = path.join(dir, name);
      const rel = relBase ? `${relBase}/${name}` : name;
      const st = lstatSync(src);
      if (st.isSymbolicLink()) {
        throw new Error(`seed/assets-critical: refused symlink ${rel}`);
      }
      if (st.isDirectory()) {
        walk(src, rel);
        continue;
      }
      if (!st.isFile()) {
        throw new Error(`seed/assets-critical: refused non-file ${rel}`);
      }
      const safeRel = assertSafeRelPath(rel, "seed/assets-critical");
      const dest = path.join(ASSETS_DIR, safeRel);
      mkdirSync(path.dirname(dest), { recursive: true });
      copyFileSync(src, dest);
      count += 1;
    }
  }
  walk(ASSETS_CRITICAL_DIR, "");
  removeSymlinksRecursive(ASSETS_DIR);
  console.log(`extract-assets: copied seed/assets-critical/ (${count} images)`);
  return true;
}

function assertSafeArchive(tarPath, label) {
  // Validate member types + paths with Python tarfile (detects links gnu tar -t can miss).
  const script = `
import sys, tarfile, os
path = sys.argv[1]
label = sys.argv[2]
allowed = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}
with tarfile.open(path, "r:gz") as tf:
    for m in tf.getmembers():
        name = m.name.lstrip("./")
        if not name or name.startswith("/") or ".." in name.split("/") or "\\0" in name:
            raise SystemExit(f"{label}: refused unsafe path {m.name!r}")
        if m.issym() or m.islnk():
            raise SystemExit(f"{label}: refused link entry {m.name!r}")
        if m.isdir():
            if not (name == "assets" or name.startswith("assets/")):
                raise SystemExit(f"{label}: refused non-assets dir {m.name!r}")
            continue
        if not m.isfile():
            raise SystemExit(f"{label}: refused non-file entry {m.name!r} type={m.type!r}")
        if not name.startswith("assets/"):
            raise SystemExit(f"{label}: refused non-assets path {m.name!r}")
        ext = os.path.splitext(name)[1].lower()
        if ext not in allowed:
            raise SystemExit(f"{label}: refused non-image path {m.name!r}")
print("ok", sum(1 for _ in tarfile.open(path, "r:gz").getmembers()))
`;
  execFileSync("python3", ["-c", script, tarPath, label], { stdio: "inherit" });
}

function safeExtract(tarPath, label, { force = false } = {}) {
  if (!existsSync(tarPath)) {
    console.log(`extract-assets: skip missing ${label}`);
    return false;
  }
  // Full archive only when assets dir is absent/empty (local optional pack).
  if (!force && label.includes("assets.tar.gz") && existsSync(ASSETS_DIR)) {
    const entries = readdirSync(ASSETS_DIR);
    if (entries.length > 0) {
      console.log(`extract-assets: public/assets already present — skip ${label}`);
      return false;
    }
  }
  ensureRealAssetsDir({ reset: false });
  assertSafeArchive(tarPath, label);
  console.log(`extract-assets: extracting ${label}`);
  // Extract regular files/dirs only via Python filter (never materialize links).
  const extractScript = `
import tarfile, sys, os
path, dest, label = sys.argv[1], sys.argv[2], sys.argv[3]
allowed = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}
with tarfile.open(path, "r:gz") as tf:
    safe = []
    for m in tf.getmembers():
        name = m.name.lstrip("./")
        if m.issym() or m.islnk():
            raise SystemExit(f"{label}: refused link {m.name!r}")
        if m.isdir():
            if name == "assets" or name.startswith("assets/"):
                safe.append(m)
            continue
        if m.isfile() and name.startswith("assets/") and os.path.splitext(name)[1].lower() in allowed:
            safe.append(m)
    tf.extractall(dest, members=safe)
`;
  execFileSync("python3", ["-c", extractScript, tarPath, ASSET_ROOT, label], {
    stdio: "inherit",
  });
  removeSymlinksRecursive(ASSETS_DIR);
  return true;
}

mkdirSync(ASSET_ROOT, { recursive: true });
// Publish ships inspectable seed/assets-critical/. Optional local tars may overlay.
copyCriticalTree({ force: true });
safeExtract(ASSETS_TAR, "seed/assets.tar.gz", { force: false });
safeExtract(ASSETS_REPAIR_TAR, "seed/assets-repair.tar.gz", { force: true });
console.log("extract-assets: done");
