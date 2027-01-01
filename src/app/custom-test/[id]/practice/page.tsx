import type { Metadata } from "next";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";

export const metadata: Metadata = { title: "Custom test — Every PYQ" };

export default function Page() {
  return <AdvancedPlayer mode="practice" exam="custom" />;
}
