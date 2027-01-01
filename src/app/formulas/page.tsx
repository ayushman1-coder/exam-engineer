import type { Metadata } from "next";
import { SheetBrowser } from "@/components/SheetBrowser";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { sheetExams } from "@/lib/sheet-exams";
import { sheetList } from "@/lib/sheets";

export const metadata: Metadata = {
  title: "Formula sheets and short notes by chapter — Every PYQ",
  description: "Formula sheets for every chapter of Physics, Chemistry, Mathematics and Biology, and short notes for English, History, Geography and current affairs, with small figures and memory lines.",
};

export default function FormulasPage() {
  const sheets = sheetList();
  return (
    <div className="space-y-6">
      <PageHeader title="Formula sheets" sketch={<Sketch name="curve" />}>
        A sheet for each of {sheets.length} chapters: the formulas and points to know, figures to picture them, and lines to
        remember them by. The same sheet serves JEE, NEET, BITSAT and NDA. English, History, Geography and current affairs have
        short notes.
      </PageHeader>
      <SheetBrowser sheets={sheets} exams={sheetExams()} />
    </div>
  );
}
