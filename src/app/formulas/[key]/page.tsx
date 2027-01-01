import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FormulaSheet } from "@/components/FormulaSheet";
import { PrintButton } from "@/components/PrintButton";
import { ChapterSketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { subjectLabel } from "@/lib/labels";
import { sheetInfo, sheetKey, sheetList } from "@/lib/sheets";
import { wallExams } from "@/lib/wall";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sheet = sheetInfo((await params).key);
  if (!sheet) return { title: "Formula sheet not found" };
  return {
    title: `${sheet.name}: formula sheet, ${subjectLabel(sheet.subject)} — Every PYQ`,
    description: `All formulas of ${sheet.name} (${subjectLabel(sheet.subject)}) on one short sheet, with figures and memory lines.`,
  };
}

export default async function Page({ params }: Props) {
  const sheet = sheetInfo((await params).key);
  if (!sheet) notFound();
  const practise = wallExams().flatMap((exam) => {
    const chapter = exam.chapters.find((c) => sheetKey(c.id) === sheet.key);
    return chapter ? [{ label: exam.label, href: chapter.href }] : [];
  });
  const all = sheetList().filter((s) => s.subject === sheet.subject);
  const at = all.findIndex((s) => s.key === sheet.key);
  const beside = [all[at - 1], all[at + 1]];
  return (
    <div className="sheet-page space-y-6">
      <PageHeader title={sheet.name} drawing sketch={<ChapterSketch id={sheet.key} subject={sheet.subject} />} back={{ href: `/formulas?subject=${sheet.subject}`, label: `${subjectLabel(sheet.subject)} formula sheets` }}>
        {sheet.size}. The highlighted ones are used most.
      </PageHeader>
      <div className="sheet-tools flex flex-wrap items-center gap-x-5 gap-y-3">
        <PrintButton />
        {practise.length ? (
          <p className="flex flex-wrap items-center gap-x-4 text-muted">
            Practise this chapter:
            {practise.map((p) => (
              <Link key={p.href} href={p.href} className="link inline-flex min-h-11 items-center">
                {p.label}
              </Link>
            ))}
          </p>
        ) : null}
      </div>
      <FormulaSheet id={sheet.key} title={sheet.name} subject={sheet.subject} />
      <nav aria-label="Other sheets" className="sheet-tools flex justify-between gap-6">
        {beside.map((s, i) =>
          s ? (
            <Link key={s.key} href={`/formulas/${s.key}`} className={`link inline-flex min-h-11 flex-col ${i ? "ml-auto text-right" : ""}`}>
              <span className="text-sm font-normal text-muted">{i ? "Next" : "Before"}</span>
              {s.name}
            </Link>
          ) : null,
        )}
      </nav>
    </div>
  );
}
