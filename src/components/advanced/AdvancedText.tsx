"use client";

import clsx from "clsx";
import katex from "katex";
import { marked } from "marked";
import { useLayoutEffect, useMemo, useRef } from "react";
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

/** The smallest size, as a share of the normal one, to which wide content shrinks. */
const MIN_FIT = 0.66;
const MIN_TABLE_FIT = 0.8;

/**
 * Makes a formula or table that is wider than its place (mostly on a phone) small
 * enough to fit. What is still too wide at the smallest size scrolls sideways.
 */
function fitWide(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-fit]")) {
    el.style.fontSize = "";
    delete el.dataset.fit;
  }
  const shrink = (el: HTMLElement, share: number) => {
    const size = parseFloat(getComputedStyle(el).fontSize);
    el.style.fontSize = `${(size * Math.max(MIN_FIT, share)).toFixed(2)}px`;
    el.dataset.fit = "";
  };
  for (const table of root.querySelectorAll<HTMLElement>("table")) {
    // A table narrows less than its letters do, so this takes a few steps.
    for (let share = 0.95; share >= MIN_TABLE_FIT && table.scrollWidth > table.clientWidth + 1; share -= 0.05) {
      table.style.fontSize = "";
      shrink(table, share);
    }
  }
  for (const box of root.querySelectorAll<HTMLElement>("p, li, .katex-display")) {
    if (box.scrollWidth <= box.clientWidth + 1) continue;
    const style = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (const formula of box.querySelectorAll<HTMLElement>(".katex")) {
      const widest = Math.max(
        0,
        ...Array.from(formula.querySelectorAll(".katex-html > span"), (part) => part.getBoundingClientRect().width),
      );
      if (widest > room) shrink(formula, (room / widest) * 0.99);
    }
  }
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
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    let live = true;
    let width = -1;
    const observer = new ResizeObserver(() => {
      if (root.clientWidth === width) return;
      width = root.clientWidth;
      fitWide(root);
    });
    observer.observe(root);
    // The formula fonts can arrive late, and they change the widths.
    void document.fonts?.ready.then(() => live && fitWide(root));
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [html]);
  return <div ref={ref} className={clsx("adv-text", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
