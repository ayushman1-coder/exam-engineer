"use client";

import clsx from "clsx";
import katex from "katex";
import { marked } from "marked";
import { useMemo } from "react";
import type { AdvancedImage } from "@/lib/advanced-types";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Very small figures are shown larger, so that they can be read on a phone. */
function imageHtml(img: AdvancedImage) {
  const longest = Math.max(img.w, img.h);
  const scale = longest > 0 && longest < 100 ? Math.min(2, 110 / longest) : 1;
  const w = Math.round(img.w * scale);
  const h = Math.round(img.h * scale);
  return `<img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.alt)}" width="${w}" height="${h}" loading="lazy" class="adv-figure" />`;
}

/** A fraction inside a fraction is set in the large style, since its digits are too small to read otherwise. */
const NESTED_FRACTION = /\\frac\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\\frac/;

/**
 * JEE Advanced content is clean Markdown with KaTeX formulas, so it skips the
 * OCR repairs in MathText. `[[IMG1]]` marks the place of the first figure.
 * A plain dollar sign is written `\$`.
 */
export function renderAdvanced(text: string, images: AdvancedImage[] = []) {
  const math: string[] = [];
  const src = text.replace(/\$\$([\s\S]+?)\$\$|(?<!\\)\$((?:[^$\\]|\\[^$])+?)\$/g, (_, block?: string, inline?: string) => {
    const tex = block ?? inline ?? "";
    math.push(
      katex.renderToString(NESTED_FRACTION.test(tex) ? `\\displaystyle ${tex}` : tex, {
        displayMode: block != null,
        throwOnError: false,
        strict: "ignore",
      }),
    );
    return `@@M${math.length - 1}@@`;
  });
  const html = marked
    .parse(escapeHtml(src), { async: false, breaks: true, gfm: true })
    .replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/g, "<u>$1</u>");
  const used = new Set<number>();
  const body = html
    .replace(/\[\[IMG(\d)\]\]/g, (_, n: string) => {
      const i = Number(n) - 1;
      if (!images[i]) return "";
      used.add(i);
      return imageHtml(images[i]);
    })
    .replace(/@@M(\d+)@@/g, (_, n: string) => math[Number(n)] ?? "");
  return body + images.filter((_, i) => !used.has(i)).map(imageHtml).join("");
}

export function AdvancedText({
  text,
  images,
  className,
}: {
  text: string;
  images?: AdvancedImage[];
  className?: string;
}) {
  const html = useMemo(() => renderAdvanced(text, images), [text, images]);
  return <div className={clsx("adv-text", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
