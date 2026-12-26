import clsx from "clsx";
import Link from "next/link";

const SETS = {
  main: [
    { href: "/years", label: "By year" },
    { href: "/chapters", label: "By chapter" },
  ],
  advanced: [
    { href: "/advanced", label: "By year" },
    { href: "/advanced/chapters", label: "By chapter" },
  ],
  neet: [
    { href: "/neet", label: "By year" },
    { href: "/neet/chapters", label: "By chapter" },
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
  return (
    <nav aria-label="Section" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex min-w-max gap-4 sm:gap-6 border-b border-border">
        {SETS[set].map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={t.href === active ? "page" : undefined}
              className={clsx(
                "-mb-px flex min-h-11 items-center border-b-3 font-semibold",
                t.href === active ? "border-brand-fill" : "border-transparent text-muted hover:text-fg",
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
