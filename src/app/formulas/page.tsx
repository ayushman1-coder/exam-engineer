import type { Metadata } from "next";
import { SheetBrowser } from "@/components/SheetBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { sheetList } from "@/lib/sheets";

export const metadata: Metadata = {
  title: "Formula sheets by chapter — Every PYQ",
  description: "Short formula sheets for every chapter of Physics, Chemistry, Mathematics and Biology, with small figures and memory lines.",
};

export default function FormulasPage() {
  const sheets = sheetList();
  return (
    <div className="space-y-6">
      <PageHeader title="Formula sheets" sketch={<Sketch name="curve" />}>
        One short sheet for each of {sheets.length} chapters: every formula, a figure to picture it, and lines to remember it
        by. The same sheet serves JEE, NEET, BITSAT and NDA.
      </PageHeader>
      <SheetBrowser sheets={sheets} />
    </div>
  );
}
