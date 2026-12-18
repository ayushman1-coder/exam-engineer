import { Suspense } from "react";
import YearClient from "./YearClient";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted p-6">Loading…</p>}>
      <YearClient />
    </Suspense>
  );
}
