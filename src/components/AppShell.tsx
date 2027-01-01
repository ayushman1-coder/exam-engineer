"use client";

import clsx from "clsx";
import { BookOpenText, ChartColumn, House, Moon, Search, SlidersHorizontal, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTACT_EMAIL } from "@/lib/contact";
import { EXAM_PLACES } from "@/lib/exams";
import { leaveFullscreen } from "@/lib/fullscreen";
import { useTheme } from "@/lib/use-theme";
import { Dialog } from "./ui/Dialog";

type Place = { href: string; label: string; also: readonly string[] };
const CUSTOM: Place = { href: "/custom-test", label: "Custom test", also: [] };
const PROGRESS: Place = {
  href: "/dashboard",
  label: "My progress",
  also: ["/history", "/revision", "/bookmarks", "/analytics", "/reports"],
};
const NAV: Place[] = [...EXAM_PLACES, CUSTOM, PROGRESS];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { theme, toggle } = useTheme();
  const [examsOpen, setExamsOpen] = useState(false);
  const inQuestionScreen =
    pathname.startsWith("/attempt/") || /^\/(advanced|neet|bitsat|nda|ssc|custom-test)\/(chapters\/)?[^/]+\/(practice|test)$/.test(pathname);
  // Full screen belongs to the question screen only.
  useEffect(() => {
    if (!inQuestionScreen) return;
    return leaveFullscreen;
  }, [inQuestionScreen]);
  useEffect(() => setExamsOpen(false), [pathname]);
  if (inQuestionScreen) return <>{children}</>;

  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const isActive = (item: Place) => [item.href, ...item.also].some(under);
  const exam = EXAM_PLACES.find(isActive);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-primary absolute top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">
        Skip to content
      </a>
      <header className="board sticky top-0 z-40 border-b border-rule">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 font-display text-[1.1875rem] font-extrabold tracking-[-0.025em] whitespace-nowrap">
            <Mark />
            Every PYQ
          </Link>
          <nav aria-label="Main" className="hidden h-full lg:block">
            <ul className="flex h-full">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item) ? "page" : undefined}
                    className={clsx(
                      "flex h-full items-center px-2.5 font-semibold whitespace-nowrap xl:px-3.5",
                      isActive(item) ? "chalk-line bg-[position:center_bottom_0.9rem] text-fg" : "text-muted hover:text-fg",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex">
            <Link href="/search" className="btn btn-ghost btn-icon max-lg:hidden" aria-label="Search questions">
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

      <footer className="mx-auto w-full max-w-6xl px-4 pt-14 pb-10 text-sm text-muted max-lg:pb-28">
        <div className="grid gap-x-10 gap-y-6 border-t border-border pt-6 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className="flex items-center gap-2.5 font-display font-bold text-fg">
              <Mark small />
              Every PYQ
            </p>
            <p className="mt-2 max-w-[56ch]">An independent practice site. It is not run by, or linked to, any exam authority or coaching institute.</p>
            <p className="mt-2">
              Mistake in a question, or a suggestion? Write to{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-11 items-center font-semibold underline hover:text-fg sm:min-h-8">
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
          <ul className="flex flex-wrap content-start gap-x-6 md:max-w-md md:justify-end">
            {[...NAV, { href: "/formulas", label: "Formula sheets" }, { href: "/search", label: "Search" }, { href: "/your-data", label: "Your data" }].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold hover:text-fg hover:underline sm:min-h-8">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </footer>

      {/* Phones and tablets: five places, within reach of the thumb. The exams open as a list. */}
      <nav
        aria-label="Main"
        className="panel fixed inset-x-0 bottom-0 z-40 border-t border-border pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          <li>
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className="tab-item" data-active={pathname === "/" || undefined}>
              <span className="tab-icon">
                <House aria-hidden size={22} />
              </span>
              Home
            </Link>
          </li>
          <li>
            <button type="button" className="tab-item" data-active={exam ? true : undefined} aria-haspopup="dialog" onClick={() => setExamsOpen(true)}>
              <span className="tab-icon">
                <BookOpenText aria-hidden size={22} />
              </span>
              Exams
            </button>
          </li>
          {[
            { ...CUSTOM, short: "My test", icon: SlidersHorizontal },
            { ...PROGRESS, short: "Progress", icon: ChartColumn },
            { href: "/search", label: "Search", short: "Search", also: [], icon: Search },
          ].map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={isActive(item) ? "page" : undefined} className="tab-item" data-active={isActive(item) || undefined}>
                <span className="tab-icon">
                  <item.icon aria-hidden size={22} />
                </span>
                {item.short}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Dialog open={examsOpen} onClose={() => setExamsOpen(false)} title="Choose an exam" sheet>
        <ul className="ruled mt-4">
          {EXAM_PLACES.map((e) => (
            <li key={e.key} data-tone={e.key}>
              <Link href={e.href} className="row min-h-15 max-sm:py-2" aria-current={exam?.key === e.key ? "page" : undefined} onClick={() => setExamsOpen(false)}>
                <span className="shrink-0 font-display text-xl whitespace-nowrap font-extrabold tracking-[-0.02em] text-tone">{e.label}</span>
                <span className="text-right text-sm text-muted">{e.about}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-secondary mt-5 w-full" onClick={() => setExamsOpen(false)}>
          Close
        </button>
      </Dialog>
    </div>
  );
}

/** A filled answer bubble: the mark of the site. */
function Mark({ small = false }: { small?: boolean }) {
  const size = small ? 18 : 24;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
      <path
        d="M6.6 12.4c.2-3.4 2.4-5.6 5.6-5.7 3.3-.1 5.5 2.2 5.4 5.5-.1 3.2-2.4 5.3-5.6 5.2-3.1-.1-5.6-2-5.4-5z"
        fill="var(--brand-fill)"
      />
    </svg>
  );
}
