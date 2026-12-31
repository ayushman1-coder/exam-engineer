"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown inside the site when a page breaks. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1>This page stopped working</h1>
      <p className="mt-3 text-lg">Your saved answers are still in this browser. Load the page again, or go back to the start.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Load it again
        </button>
        <Link href="/" className="btn btn-secondary">
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
