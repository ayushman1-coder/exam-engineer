"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useState } from "react";
import { useTheme } from "./ThemeProvider";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/years", label: "PYQ by Year" },
  { href: "/advanced", label: "JEE Advanced" },
  { href: "/neet", label: "NEET" },
  { href: "/chapters", label: "Chapter Practice" },
  { href: "/custom-test", label: "Custom Test" },
  { href: "/revision", label: "Revision Centre" },
  { href: "/bookmarks", label: "Bookmarks" },
  { href: "/analytics", label: "Analytics" },
  { href: "/history", label: "Test History" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const hideChrome =
    pathname?.startsWith("/attempt/") || /^\/(advanced|neet)\/(chapters\/)?[^/]+\/(practice|test)$/.test(pathname || "");
  const isHome = pathname === "/";

  if (hideChrome) return <>{children}</>;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-[color-mix(in_oklab,var(--bg-elevated)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            {/* .btn sets display itself, so the wrapper hides it on wide screens. */}
            <div className="xl:hidden">
              <button
                className="btn btn-ghost"
                onClick={() => setOpen((v) => !v)}
                aria-label="Menu"
              >
                Menu
              </button>
            </div>
            <Link
              href="/"
              className="font-[family-name:var(--font-source-serif)] text-xl font-semibold tracking-tight whitespace-nowrap text-brand-ink"
            >
              Exam Engineer
            </Link>
          </div>
          <nav className="hidden items-center gap-0.5 xl:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "rounded-md px-2 py-1.5 text-sm font-medium whitespace-nowrap transition",
                  pathname === item.href || pathname?.startsWith(`${item.href}/`)
                    ? "bg-brand text-white"
                    : "text-muted hover:bg-[color-mix(in_oklab,var(--brand)_10%,transparent)] hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            ))}
            <Link href="/search" className="btn btn-ghost text-sm">
              Search
            </Link>
            <button className="btn btn-secondary text-sm" onClick={toggle} type="button">
              {theme === "dark" ? "Light" : "Dark"}
            </button>
          </nav>
        </div>
        {open ? (
          <div className="border-t border-border px-4 py-3 xl:hidden">
            <div className="flex flex-col gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-2 py-2 text-sm"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/search"
                className="rounded-md px-2 py-2 text-sm"
                onClick={() => setOpen(false)}
              >
                Search
              </Link>
              <button className="btn btn-secondary mt-2 w-fit text-sm" onClick={toggle} type="button">
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>
          </div>
        ) : null}
      </header>
      {!isHome ? (
        <div className="mx-auto max-w-7xl px-4 pt-3">
          <p className="rounded-md border border-border bg-elevated px-3 py-2 text-xs text-muted">
            No login in Version 1. Progress, bookmarks and test history are saved to an anonymous
            guest ID on this browser/device.
          </p>
        </div>
      ) : null}
      <main className={clsx("mx-auto max-w-7xl px-4", isHome ? "py-4 md:py-6" : "py-6")}>
        {children}
      </main>
    </div>
  );
}
