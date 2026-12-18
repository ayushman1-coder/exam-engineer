import { Suspense } from "react";
import PaperClient from "./PaperClient";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted p-6">Loading…</p>}>
      <PaperClient />
    </Suspense>
  );
}
