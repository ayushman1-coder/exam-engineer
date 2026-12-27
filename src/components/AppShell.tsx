"use client";

import clsx from "clsx";
import { Atom, BookOpenText, ChartColumn, Leaf, Moon, Search, SlidersHorizontal, Sun, Timer } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { leaveFullscreen } from "@/lib/fullscreen";
import { useTheme } from "@/lib/use-theme";

const NAV = [
  { href: "/years", label: "JEE Main", icon: BookOpenText, also: ["/chapters", "/papers"] },
  { href: "/advanced", label: "JEE Advanced", short: "Advanced", icon: Atom, also: [] },
  { href: "/neet", label: "NEET", icon: Leaf, also: [] },
  { href: "/bitsat", label: "BITSAT", icon: Timer, also: [] },
  { href: "/custom-test", label: "Custom test", short: "Custom", icon: SlidersHorizontal, also: [] },
  {
    href: "/dashboard",
    label: "My progress",
    short: "Progress",
    icon: ChartColumn,
    also: ["/history", "/revision", "/bookmarks", "/analytics", "/reports"],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { theme, toggle } = useTheme();
  const inQuestionScreen =
    pathname.startsWith("/attempt/") || /^\/(advanced|neet|bitsat|custom-test)\/(chapters\/)?[^/]+\/(practice|test)$/.test(pathname);
  // Full screen belongs to the question screen only.
  useEffect(() => {
    if (!inQuestionScreen) return;
    return leaveFullscreen;
  }, [inQuestionScreen]);
  if (inQuestionScreen) return <>{children}</>;

  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const isActive = (item: (typeof NAV)[number]) => [item.href, ...item.also].some(under);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-primary absolute top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">
        Skip to content
      </a>
      <header className="board sticky top-0 z-40 border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link href="/" className="font-display text-xl font-extrabold tracking-tight whitespace-nowrap [font-stretch:110%]">
            Exam Engineer
          </Link>
          <nav aria-label="Main" className="hidden h-full lg:block">
            <ul className="flex h-full">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item) ? "page" : undefined}
                    className={clsx(
                      "flex h-full items-center border-y-3 border-t-transparent px-2.5 font-semibold whitespace-nowrap lg:px-3.5",
                      isActive(item) ? "border-b-brand-fill" : "border-b-transparent text-muted hover:text-fg",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex">
            <Link href="/search" className="btn btn-ghost btn-icon" aria-label="Search questions">
              <Search aria-hidden size={20} />
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={toggle}
              aria-label={theme === "dark" ? "Use light colours" : "Use dark colours"}
            >
              {theme === "dark" ? <Sun aria-hidden size={20} /> : <Moon aria-hidden size={20} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pt-6 pb-8 text-sm text-muted max-lg:pb-28">
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-border pt-5">
          <p className="max-w-[60ch]">An independent practice site. It is not run by NTA, the IITs, BITS Pilani or any exam authority.</p>
          <Link href="/your-data" className="link">
            Your data
          </Link>
        </div>
      </footer>

      {/* Phones and tablets: the same places, within reach of the thumb. */}
      <nav
        aria-label="Main"
        className="panel fixed inset-x-0 bottom-0 z-40 border-t border-border pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-6">
          {NAV.map((item) => {
            const active = isActive(item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
                    active ? "text-fg" : "text-muted",
                  )}
                >
                  <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-brand-fill text-brand-on")}>
                    <item.icon aria-hidden size={21} />
                  </span>
                  {item.short || item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
