import clsx from "clsx";
import Link from "next/link";

/** Switch between the paper list and the chapter list. */
export function AdvancedTabs({ active }: { active: "years" | "chapters" }) {
  const tabs = [
    { key: "years", href: "/advanced", label: "By year" },
    { key: "chapters", href: "/advanced/chapters", label: "By chapter" },
  ];
  return (
    <nav aria-label="JEE Advanced" className="flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={clsx("btn", t.key === active ? "btn-primary" : "btn-secondary")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
