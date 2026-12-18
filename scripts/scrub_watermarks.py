#!/usr/bin/env python3
"""
Scrub AcadXL / light-gray watermarks from PYQ option/stem figures.

Produces black line-art on a plain white background. Keeps dark ink;
drops mid-gray watermark text and stray header bleed when asked.

Usage:
  python3 scripts/scrub_watermarks.py path/to/img.png [--crop-top N] [--out path]
  python3 scripts/scrub_watermarks.py --batch dir/q30_option_*.png --crop-top 28
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps


def scrub_to_white(
    im: Image.Image,
    *,
    threshold: int = 168,
    crop_top: int = 0,
    crop_bottom: int = 0,
    crop_left: int = 0,
    crop_right: int = 0,
) -> Image.Image:
    """Binarize to black ink on pure white; optional edge crops for bleed/labels."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    left = max(0, crop_left)
    top = max(0, crop_top)
    right = max(left + 1, w - max(0, crop_right))
    bottom = max(top + 1, h - max(0, crop_bottom))
    rgb = rgb.crop((left, top, right, bottom))

    g = ImageOps.grayscale(rgb)
    g = ImageEnhance.Contrast(g).enhance(1.55)
    arr = np.asarray(g).astype(np.float32)
    bw = np.where(arr < threshold, 0, 255).astype(np.uint8)
    out = Image.fromarray(bw, mode="L").filter(ImageFilter.MedianFilter(size=3))
    a2 = np.asarray(out)
    a2 = np.where(a2 < 128, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([a2, a2, a2], axis=-1))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("paths", nargs="*", type=Path)
    ap.add_argument("--batch", nargs="+", type=Path, help="Glob-expanded paths")
    ap.add_argument("--out", type=Path, help="Single-file output path")
    ap.add_argument("--outdir", type=Path, help="Write scrubbed copies here")
    ap.add_argument("--inplace", action="store_true")
    ap.add_argument("--threshold", type=int, default=168)
    ap.add_argument("--crop-top", type=int, default=0)
    ap.add_argument("--crop-bottom", type=int, default=0)
    ap.add_argument("--crop-left", type=int, default=0)
    ap.add_argument("--crop-right", type=int, default=0)
    args = ap.parse_args()

    paths = list(args.paths or [])
    if args.batch:
        paths.extend(args.batch)
    if not paths:
        ap.error("no input paths")

    for src in paths:
        im = Image.open(src)
        out = scrub_to_white(
            im,
            threshold=args.threshold,
            crop_top=args.crop_top,
            crop_bottom=args.crop_bottom,
            crop_left=args.crop_left,
            crop_right=args.crop_right,
        )
        if args.out and len(paths) == 1:
            dest = args.out
        elif args.outdir:
            args.outdir.mkdir(parents=True, exist_ok=True)
            dest = args.outdir / src.name
        elif args.inplace:
            dest = src
        else:
            dest = src.with_name(src.stem + "_scrubbed" + src.suffix)
        # Always write PNG for crisp line art
        if dest.suffix.lower() in {".jpg", ".jpeg"}:
            dest = dest.with_suffix(".png")
        out.save(dest, optimize=True)
        print(f"{src.name} -> {dest} ({out.size[0]}x{out.size[1]})")


if __name__ == "__main__":
    main()
