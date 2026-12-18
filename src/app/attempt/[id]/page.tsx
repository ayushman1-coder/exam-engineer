import { Suspense } from "react";
import AttemptClient from "./AttemptClient";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted p-6">Loading…</p>}>
      <AttemptClient />
    </Suspense>
  );
}
