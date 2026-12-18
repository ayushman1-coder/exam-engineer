import { Suspense } from "react";
import ChapterClient from "./ChapterClient";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted p-6">Loading…</p>}>
      <ChapterClient />
    </Suspense>
  );
}
