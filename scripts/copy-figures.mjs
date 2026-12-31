/**
 * Copy the figures of all questions from seed/assets-critical/ to public/assets/,
 * where the site serves them. Only plain image files are accepted: a link, or any
 * other kind of file, stops the build.
 */
import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "seed", "assets-critical");
const DEST = path.join(ROOT, "public", "assets");
const IMAGE = /\.(png|jpe?g|webp|gif|svg)$/i;

let count = 0;

function copyFolder(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const file = path.join(from, name);
    const stat = lstatSync(file);
    if (stat.isDirectory()) {
      copyFolder(file, path.join(to, name));
    } else if (stat.isFile() && IMAGE.test(name)) {
      copyFileSync(file, path.join(to, name));
      count += 1;
    } else {
      throw new Error(`Not a plain image file: ${path.relative(ROOT, file)}`);
    }
  }
}

rmSync(DEST, { recursive: true, force: true });
copyFolder(SRC, DEST);
console.log(`figures: copied ${count} images to public/assets`);
