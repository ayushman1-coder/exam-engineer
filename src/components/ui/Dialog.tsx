"use client";

import clsx from "clsx";
import { useEffect, useRef } from "react";

/** Modal on the native dialog element: it traps focus and closes with Escape. */
export function Dialog({
  open,
  onClose,
  title,
  sheet = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Rises from the bottom edge on phones, within reach of the thumb. */
  sheet?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (open && el && !el.open) el.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      // m-auto is set here, as a utility: a parent's space-y-* would otherwise pin the dialog to the top of the window.
      className={clsx("dialog m-auto", sheet && "dialog-sheet")}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open ? (
        <>
          <h2 className="text-2xl">{title}</h2>
          {children}
        </>
      ) : null}
    </dialog>
  );
}
