import { Suspense } from "react";
import SearchClient from "./SearchClient";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted p-6">Loading…</p>}>
      <SearchClient />
    </Suspense>
  );
}
