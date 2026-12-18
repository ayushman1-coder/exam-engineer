#!/usr/bin/env python3
"""Convert ExamSIDE MathJax SVG snippets into readable TeX.

The previous extractor concatenated glyph codepoints and guessed superscripts
from digit adjacency. That turned H2O into H^{2}O, dropped real subscripts, and
flattened fractions. This walker follows SVG groups: script-sized groups become
^{} / _{}, and a group that contains a fraction bar becomes \\dfrac{}{}.
"""

from __future__ import annotations

import html
import re
import unicodedata
from html.parser import HTMLParser


_GREEK = {
    0x03B1: r"\alpha",
    0x03B2: r"\beta",
    0x03B3: r"\gamma",
    0x03B4: r"\delta",
    0x03B5: r"\varepsilon",
    0x03B6: r"\zeta",
    0x03B7: r"\eta",
    0x03B8: r"\theta",
    0x03B9: r"\iota",
    0x03BA: r"\kappa",
    0x03BB: r"\lambda",
    0x03BC: r"\mu",
    0x03BD: r"\nu",
    0x03BE: r"\xi",
    0x03C0: r"\pi",
    0x03C1: r"\rho",
    0x03C3: r"\sigma",
    0x03C4: r"\tau",
    0x03C5: r"\upsilon",
    0x03C6: r"\phi",
    0x03C7: r"\chi",
    0x03C8: r"\psi",
    0x03C9: r"\omega",
    0x0393: r"\Gamma",
    0x0394: r"\Delta",
    0x0398: r"\Theta",
    0x039B: r"\Lambda",
    0x039E: r"\Xi",
    0x03A0: r"\Pi",
    0x03A3: r"\Sigma",
    0x03A6: r"\Phi",
    0x03A8: r"\Psi",
    0x03A9: r"\Omega",
    0x03D1: r"\vartheta",
    0x03D5: r"\varphi",
    0x03F5: r"\epsilon",
}

_OPS = {
    0x2212: "-",
    0x2013: "-",
    0x2014: "-",
    0x00D7: r"\times ",
    0x22C5: r"\cdot ",
    0x00B7: r"\cdot ",
    0x2192: r"\to ",
    0x2190: r"\leftarrow ",
    0x21D2: r"\Rightarrow ",
    0x21D4: r"\Leftrightarrow ",
    0x2264: r"\le ",
    0x2265: r"\ge ",
    0x2260: r"\ne ",
    0x2248: r"\approx ",
    0x221E: r"\infty ",
    0x00B1: r"\pm ",
    0x2213: r"\mp ",
    0x00B0: r"\circ",
    0x2218: r"\circ",
    0x2032: "'",
    0x2033: "''",
    0x2202: r"\partial ",
    0x2207: r"\nabla ",
    0x222B: r"\int ",
    0x2211: r"\sum ",
    0x220F: r"\prod ",
    0x221A: r"\sqrt ",
    0x2208: r"\in ",
    0x2209: r"\notin ",
    0x2282: r"\subset ",
    0x2229: r"\cap ",
    0x222A: r"\cup ",
    0x2220: r"\angle ",
    0x22A5: r"\perp ",
    0x2225: r"\parallel ",
    0x223C: r"\sim ",
    0x2245: r"\cong ",
    0x2261: r"\equiv ",
    0x221D: r"\propto ",
    0x2026: r"\ldots ",
    0x22EF: r"\cdots ",
    0x00F7: r"\div ",
    0x2329: r"\langle ",
    0x232A: r"\rangle ",
    0x27E8: r"\langle ",
    0x27E9: r"\rangle ",
}


def _italic_base(cp: int) -> int | None:
    """Map mathematical alphanumeric symbols back to ASCII / Greek."""
    # Digits
    ranges = (
        (0x1D7CE, 0x1D7D7, ord("0")),  # bold
        (0x1D7D8, 0x1D7E1, ord("0")),
        (0x1D7E2, 0x1D7EB, ord("0")),
        (0x1D7EC, 0x1D7F5, ord("0")),
        (0x1D7F6, 0x1D7FF, ord("0")),
    )
    for a, b, base in ranges:
        if a <= cp <= b:
            return base + (cp - a)
    # Latin capitals / small across the math alphabets (bold, italic, bold italic, script...)
    # Each alphabet is 52 letters: A-Z then a-z, except a few holes handled below.
    letter_blocks = (
        0x1D400,
        0x1D434,
        0x1D468,
        0x1D49C,
        0x1D4D0,
        0x1D504,
        0x1D538,
        0x1D56C,
        0x1D5A0,
        0x1D5D4,
        0x1D608,
        0x1D63C,
        0x1D670,
    )
    for start in letter_blocks:
        if start <= cp < start + 52:
            off = cp - start
            return ord("A") + off if off < 26 else ord("a") + (off - 26)
    # Greek italic / bold italic blocks start at alpha = 0x1D6FC etc.
    greek_starts = (0x1D6A8, 0x1D6E2, 0x1D71C, 0x1D756, 0x1D790)
    for start in greek_starts:
        # capital Alpha..Omega then nabla, alpha..omega, variants
        if start <= cp <= start + 0x39:
            # Map through NFKC-ish: mathematical greek capitals occupy 0..24 (Alpha-Omega)
            off = cp - start
            if off <= 24:
                # Alpha is U+0391, but Theta/etc. holes: the math block is contiguous
                # Alpha(0) ... Rho(16), varTheta(17), Sigma(18) ... Omega(24)
                caps = [
                    0x391, 0x392, 0x393, 0x394, 0x395, 0x396, 0x397, 0x398,
                    0x399, 0x39A, 0x39B, 0x39C, 0x39D, 0x39E, 0x39F, 0x3A0,
                    0x3A1, 0x3F4, 0x3A3, 0x3A4, 0x3A5, 0x3A6, 0x3A7, 0x3A8, 0x3A9,
                ]
                if off < len(caps):
                    return caps[off]
            # lowercase starts at offset 26 (nabla at 25)
            if 26 <= off <= 50:
                low = [
                    0x3B1, 0x3B2, 0x3B3, 0x3B4, 0x3B5, 0x3B6, 0x3B7, 0x3B8,
                    0x3B9, 0x3BA, 0x3BB, 0x3BC, 0x3BD, 0x3BE, 0x3BF, 0x3C0,
                    0x3C1, 0x3D1, 0x3C3, 0x3C4, 0x3C5, 0x3C6, 0x3C7, 0x3C8, 0x3C9,
                ]
                idx = off - 26
                if idx < len(low):
                    return low[idx]
    # letterlike leftovers that NFKC handles
    nfkc = unicodedata.normalize("NFKC", chr(cp))
    if len(nfkc) == 1:
        return ord(nfkc)
    return None


def glyph_to_tex(cp: int) -> str:
    if cp in _OPS:
        return _OPS[cp]
    base = cp
    mapped = _italic_base(cp)
    if mapped is not None:
        base = mapped
    if base in _GREEK:
        return _GREEK[base] + " "
    if base in _OPS:
        return _OPS[base]
    if 0x20 <= base < 0x7F:
        ch = chr(base)
        if ch in "{}#$%&_":
            return "\\" + ch
        return ch
    # degree sign already handled; leftover unicode
    ch = chr(base)
    nfkc = unicodedata.normalize("NFKC", ch)
    if nfkc != ch and all(ord(c) < 0x300 for c in nfkc):
        return nfkc
    return ch


def _parse_transform(raw: str | None) -> tuple[float, float, float]:
    tx = ty = 0.0
    scale = 1.0
    if not raw:
        return tx, ty, scale
    for m in re.finditer(
        r"translate\(\s*([-\d.]+)(?:[,\s]+([-\d.]+))?\s*\)|scale\(\s*([-\d.]+)(?:[,\s]+([-\d.]+))?\s*\)",
        raw,
    ):
        if m.group(1) is not None:
            tx += float(m.group(1))
            ty += float(m.group(2) or 0.0)
        elif m.group(3) is not None:
            scale *= abs(float(m.group(3)))
    return tx, ty, scale


class _Node:
    __slots__ = ("kind", "attrs", "children", "href")

    def __init__(self, kind: str, attrs: dict | None = None):
        self.kind = kind
        self.attrs = attrs or {}
        self.children: list[_Node] = []
        self.href = ""


class _SvgParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.root = _Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        if tag in {"g", "svg", "svg:g"}:
            node = _Node("g", ad)
            self.stack[-1].children.append(node)
            self.stack.append(node)
        elif tag == "use":
            node = _Node("use", ad)
            node.href = ad.get("href") or ad.get("xlink:href") or ""
            self.stack[-1].children.append(node)
        elif tag == "rect":
            self.stack[-1].children.append(_Node("rect", ad))
        elif tag in {"path", "line", "polyline"}:
            self.stack[-1].children.append(_Node(tag, ad))

    def handle_endtag(self, tag: str) -> None:
        if tag in {"g", "svg", "svg:g"} and len(self.stack) > 1:
            self.stack.pop()

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        if tag in {"g", "svg"}:
            self.handle_endtag(tag)


def _href_cp(href: str) -> int | None:
    m = re.search(r"MJX-TEX-[A-Z]+-([0-9A-F]+)$", href)
    if not m:
        return None
    hx = m.group(1)
    try:
        return int(hx, 16)
    except ValueError:
        return None


def _is_fraction_bar(node: _Node) -> bool:
    if node.kind != "rect":
        return False
    try:
        w = float(node.attrs.get("width") or 0)
        h = float(node.attrs.get("height") or 0)
    except ValueError:
        return False
    return w >= 80 and 0 < h <= 120


def _group_shift(node: _Node) -> tuple[float, float, float]:
    return _parse_transform(node.attrs.get("transform"))


def _is_sqrt_group(node: _Node) -> bool:
    uses = []

    def walk(n: _Node) -> None:
        if n.kind == "use":
            uses.append(n.href)
        for c in n.children:
            walk(c)

    walk(node)
    return len(uses) == 1 and uses[0].endswith("-221A")


def _render(node: _Node) -> str:
    if node.kind == "use":
        cp = _href_cp(node.href)
        if cp is None:
            return ""
        return glyph_to_tex(cp)
    if node.kind == "rect":
        return ""
    if node.kind in {"path", "line", "polyline"}:
        return ""

    # Fraction: this group holds a bar plus a numerator and a denominator.
    # Display fractions often keep the normal glyph size, so y-offset matters
    # more than scale.
    bars = [c for c in node.children if _is_fraction_bar(c)]
    if bars and node.kind == "g":
        shifted = []
        others = []
        for c in node.children:
            if c.kind == "rect":
                continue
            _tx, ty, sc = _group_shift(c) if c.kind == "g" else (0.0, 0.0, 1.0)
            if c.kind == "g" and abs(ty) >= 80:
                shifted.append((ty, c))
            else:
                others.append(c)
        ups = [c for ty, c in shifted if ty > 0]
        downs = [c for ty, c in shifted if ty < 0]
        if ups and downs:
            num = "".join(_render(c).strip() for c in ups)
            den = "".join(_render(c).strip() for c in downs)
            mid = "".join(_render(c) for c in others)
            piece = rf"\dfrac{{{num}}}{{{den}}}"
            return (mid + piece) if mid else piece

    parts: list[str] = []
    children = node.children
    i = 0
    while i < len(children):
        child = children[i]
        # Square root: the radical glyph is followed by the radicand group.
        if child.kind == "g" and _is_sqrt_group(child) and i + 1 < len(children):
            rad = _render(children[i + 1]).strip()
            parts.append(rf"\sqrt{{{rad}}}" if rad else r"\sqrt{}")
            i += 2
            continue
        if child.kind != "g":
            parts.append(_render(child))
            i += 1
            continue
        _tx, ty, sc = _group_shift(child)
        body = _render(child).strip()
        if not body:
            i += 1
            continue
        if sc < 0.9 and ty >= 80:
            parts.append("^{" + body + "}")
        elif sc < 0.9 and ty <= -40:
            parts.append("_{" + body + "}")
        else:
            parts.append(body)
        i += 1
    return "".join(parts)


_COMMANDS = sorted(
    {
        "alpha", "beta", "gamma", "delta", "varepsilon", "epsilon", "zeta", "eta",
        "theta", "iota", "kappa", "lambda", "mu", "nu", "xi", "pi", "rho",
        "sigma", "tau", "upsilon", "phi", "chi", "psi", "omega", "Gamma",
        "Delta", "Theta", "Lambda", "Xi", "Pi", "Sigma", "Phi", "Psi", "Omega",
        "vartheta", "varphi", "times", "cdot", "to", "leftarrow", "Rightarrow",
        "Leftrightarrow", "le", "ge", "ne", "approx", "infty", "pm", "mp",
        "circ", "partial", "nabla", "int", "sum", "prod", "sqrt", "in",
        "notin", "subset", "cap", "cup", "angle", "perp", "parallel", "sim",
        "cong", "equiv", "propto", "ldots", "cdots", "div", "langle", "rangle",
        "dfrac", "frac",
    },
    key=len,
    reverse=True,
)


def _space_commands(tex: str) -> str:
    """Keep TeX command names intact and separate them from a following letter."""
    out: list[str] = []
    i = 0
    n = len(tex)
    while i < n:
        if tex[i] == "\\" and i + 1 < n and tex[i + 1].isalpha():
            j = i + 1
            while j < n and tex[j].isalpha():
                j += 1
            word = tex[i + 1 : j]
            cmd = None
            for name in _COMMANDS:
                if word == name or word.startswith(name):
                    cmd = name
                    break
            if cmd is None:
                out.append(tex[i:j])
                i = j
                continue
            out.append("\\" + cmd)
            rest = word[len(cmd) :]
            if rest:
                out.append(" ")
                out.append(rest)
            elif j < n and tex[j].isalpha():
                out.append(" ")
            i = j
            continue
        out.append(tex[i])
        i += 1
    return "".join(out)


def mjx_to_tex(chunk: str) -> str:
    parser = _SvgParser()
    try:
        parser.feed(chunk)
        parser.close()
    except Exception:
        return ""
    tex = _render(parser.root)
    tex = re.sub(r"\s+", " ", tex).strip()
    tex = tex.replace(r"\ ", " ")
    # \\alpha t was glued because group rendering strips the command's trailing space.
    tex = _space_commands(tex)
    # Accents are separate glyphs placed over the preceding letter.
    tex = re.sub(r"([A-Za-z])\s*¯", r"\\bar{\1}", tex)
    tex = re.sub(r"([A-Za-z])\s*⃗", r"\\vec{\1}", tex)
    tex = re.sub(r"([A-Za-z])\s*˙", r"\\dot{\1}", tex)
    tex = re.sub(r"([A-Za-z])\s*ˆ", r"\\hat{\1}", tex)
    tex = re.sub(r"([A-Za-z])\s*~", r"\\tilde{\1}", tex)
    # Baseline degree signs; superscript groups already wrap \circ.
    tex = tex.replace("^{\\circ}", "\x00DEG\x00")
    tex = tex.replace("\\circ", "^{\\circ}")
    tex = tex.replace("\x00DEG\x00", "^{\\circ}")
    return tex.strip()


def html_to_text(s: str | None) -> str:
    if not s:
        return ""

    def repl(m: re.Match[str]) -> str:
        tex = mjx_to_tex(m.group(0))
        return f"${tex}$" if tex else "[MATH]"

    s = re.sub(r"<mjx-container\b[^>]*>.*?</mjx-container>", repl, s, flags=re.S)
    s = re.sub(r"<sub>(.*?)</sub>", lambda m: f"$_{{{m.group(1)}}}$", s, flags=re.S | re.I)
    s = re.sub(r"<sup>(.*?)</sup>", lambda m: f"$^{{{m.group(1)}}}$", s, flags=re.S | re.I)
    s = re.sub(r"<img[^>]*>", "[IMG]", s)
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"</p>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()
