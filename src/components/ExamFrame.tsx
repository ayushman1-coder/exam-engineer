"use client";

import clsx from "clsx";
import { LayoutGrid, Maximize, Minimize, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { enterFullscreen, leaveFullscreen, useCanFullscreen, useIsFullscreen } from "@/lib/fullscreen";

/**
 * The screen around a question, shared by every exam: title and timer on top,
 * the question, actions in reach at the bottom, and the question list. The list
 * is a side column on wide screens and a drawer on phones.
 */
export function ExamFrame({
  title,
  tone,
  kind,
  position,
  timer,
  headerAction,
  onExit,
  sections,
  palette,
  paletteOpen,
  onPaletteOpen,
  actions,
  children,
}: {
  title: string;
  /** The subject of the question: its colour runs under the header. */
  tone?: string;
  kind: string;
  /** "12 of 75" */
  position: string;
  timer?: React.ReactNode;
  headerAction?: React.ReactNode;
  onExit: () => void;
  sections?: React.ReactNode;
  palette: React.ReactNode;
  paletteOpen: boolean;
  onPaletteOpen: (open: boolean) => void;
  actions: React.ReactNode;
  children: React.ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const canFullscreen = useCanFullscreen();
  const isFullscreen = useIsFullscreen();
  useEffect(() => {
    const el = drawer.current;
    if (paletteOpen && el && !el.open) el.showModal();
    if (!paletteOpen && el?.open) el.close();
  }, [paletteOpen]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="board sticky top-0 z-30" data-tone={tone}>
        <div className="mx-auto flex min-h-16 max-w-7xl items-center gap-1 px-1.5 py-2 sm:gap-3 sm:px-4">
          <button type="button" className="btn btn-ghost btn-icon" onClick={onExit} aria-label="Exit">
            <X aria-hidden size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-extrabold tracking-[-0.015em] sm:text-lg">{title}</h1>
            <p className="truncate text-sm text-muted">
              <span className="lg:hidden">{position}, </span>
              <span className="max-lg:lowercase">{kind}</span>
            </p>
          </div>
          {timer}
          {canFullscreen ? (
            <button
              type="button"
              className="btn btn-ghost btn-icon max-sm:hidden"
              onClick={isFullscreen ? leaveFullscreen : enterFullscreen}
              aria-label={isFullscreen ? "Leave full screen" : "Full screen"}
              title={isFullscreen ? "Leave full screen" : "Full screen"}
            >
              {isFullscreen ? <Minimize aria-hidden size={20} /> : <Maximize aria-hidden size={20} />}
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary px-3 lg:hidden"
            onClick={() => onPaletteOpen(true)}
            aria-label={`Question list, now on question ${position}`}
          >
            <LayoutGrid aria-hidden size={18} />
            <span className="max-sm:hidden">Questions</span>
          </button>
          {headerAction}
        </div>
        <div aria-hidden className="h-[3px] bg-tone transition-colors duration-300" />
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-4">
        <div className="flex min-w-0 flex-col">
          <main className="flex-1 space-y-4 px-4 py-4 lg:px-0 lg:py-6">
            {sections}
            {children}
          </main>
          <div className="sticky bottom-0 z-20 border-t border-border bg-elevated/95 px-2.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:px-3 sm:pt-3 sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm lg:rounded-t-xl lg:border lg:border-b-0 lg:px-4">
            <div className="exam-actions flex items-center gap-1.5 sm:gap-2">{actions}</div>
          </div>
        </div>
        <aside aria-label="Question list" className="py-6 max-lg:hidden">
          <div className="panel sticky top-22 max-h-[calc(100dvh-7rem)] space-y-5 overflow-y-auto rounded-xl p-4">
            {palette}
          </div>
        </aside>
      </div>

      <dialog
        ref={drawer}
        aria-label="Question list"
        onClose={() => onPaletteOpen(false)}
        onClick={(e) => e.target === e.currentTarget && onPaletteOpen(false)}
        className={clsx("dialog m-auto mr-0 h-dvh max-h-none w-[min(22rem,calc(100vw-2.5rem))] rounded-r-none p-0")}
      >
        {paletteOpen ? (
          <div className="space-y-5 p-4">
            <div className="flex items-center justify-between">
              <h2>Questions</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => onPaletteOpen(false)} aria-label="Close">
                <X aria-hidden size={22} />
              </button>
            </div>
            {palette}
            {canFullscreen ? (
              <button
                type="button"
                className="btn btn-secondary w-full sm:hidden"
                onClick={() => {
                  if (isFullscreen) leaveFullscreen();
                  else enterFullscreen();
                  onPaletteOpen(false);
                }}
              >
                {isFullscreen ? <Minimize aria-hidden size={18} /> : <Maximize aria-hidden size={18} />}
                {isFullscreen ? "Leave full screen" : "Full screen"}
              </button>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

/** Jump to the first question of a subject. */
export function SubjectButtons({
  items,
  onPick,
}: {
  items: Array<{ key: string; label: string; count: number; active: boolean }>;
  onPick: (key: string) => void;
}) {
  if (items.length < 2) return null;
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <div className="flex min-w-max gap-2">
        {items.map((s) => (
          <button key={s.key} type="button" data-tone={s.key.toLowerCase()} aria-pressed={s.active} className="chip" onClick={() => onPick(s.key)}>
            {s.label} <span className="opacity-90">{s.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Left and right arrows move between questions, unless the reader is typing. */
export function useArrowKeys(onPrevious: () => void, onNext: () => void) {
  const latest = useRef({ onPrevious, onNext });
  useEffect(() => {
    latest.current = { onPrevious, onNext };
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select, dialog, [role=radio]")) return;
      if (e.key === "ArrowRight") latest.current.onNext();
      if (e.key === "ArrowLeft") latest.current.onPrevious();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
}
