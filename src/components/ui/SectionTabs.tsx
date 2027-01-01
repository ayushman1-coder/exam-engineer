"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** The formula sheets of one exam: JEE has no Biology, NEET has no Mathematics. */
const formulas = (exam: string) => ({ href: `/formulas?exam=${exam}`, label: "Formula sheets" });
const SETS = {
  main: [
    { href: "/years", label: "By year" },
    { href: "/chapters", label: "By chapter" },
    formulas("main"),
  ],
  advanced: [
    { href: "/advanced", label: "By year" },
    { href: "/advanced/chapters", label: "By chapter" },
    formulas("advanced"),
  ],
  neet: [
    { href: "/neet", label: "By year" },
    { href: "/neet/chapters", label: "By chapter" },
    formulas("neet"),
  ],
  bitsat: [
    { href: "/bitsat", label: "By year" },
    { href: "/bitsat/chapters", label: "By chapter" },
    formulas("bitsat"),
  ],
  nda: [
    { href: "/nda", label: "By year" },
    { href: "/nda/chapters", label: "By chapter" },
    formulas("nda"),
  ],
  progress: [
    { href: "/dashboard", label: "Overview" },
    { href: "/history", label: "History" },
    { href: "/revision", label: "Revision" },
    { href: "/bookmarks", label: "Bookmarks" },
    { href: "/analytics", label: "Analytics" },
  ],
};

/** Links between the pages of one section. */
export function SectionTabs({ set, active }: { set: keyof typeof SETS; active: string }) {
  const strip = useRef<HTMLElement>(null);
  // On a phone the strip is wider than the screen: bring the current tab into view.
  useEffect(() => {
    const el = strip.current;
    const tab = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && tab) el.scrollLeft = tab.offsetLeft + tab.offsetWidth - el.clientWidth + 40;
  }, [active]);
  return (
    <nav ref={strip} aria-label="Section" className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex min-w-max gap-4 border-b border-border sm:gap-7">
        {SETS[set].map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              // Analytics brings the chart library with it: load that only when it is opened.
              prefetch={t.href === "/analytics" ? false : undefined}
              aria-current={t.href === active ? "page" : undefined}
              className={clsx(
                "flex min-h-12 items-center font-semibold",
                t.href === active ? "chalk-line bg-[position:center_bottom_-0.05rem] text-fg" : "text-muted hover:text-fg",
              )}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
