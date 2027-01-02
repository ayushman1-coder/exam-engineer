import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FormulaSheet } from "@/components/FormulaSheet";
import { PrintButton } from "@/components/PrintButton";
import { ChapterSketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { subjectLabel } from "@/lib/labels";
import { sheetExams } from "@/lib/sheet-exams";
import { sheetInfo, sheetKey, sheetList, sheetWord } from "@/lib/sheets";
import { wallExams } from "@/lib/wall";

type Props = { params: Promise<{ key: string }>; searchParams: Promise<{ exam?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sheet = sheetInfo((await params).key);
  if (!sheet) return { title: "Formula sheet not found" };
  return {
    title: `${sheet.name}: ${sheetWord(sheet.subject).toLowerCase()}, ${subjectLabel(sheet.subject)} — Every PYQ`,
    description: sheet.notes
      ? `Short notes on ${sheet.name} (${subjectLabel(sheet.subject)}) on one sheet: the points to know and lines to remember them by.`
      : `The formulas of ${sheet.name} (${subjectLabel(sheet.subject)}) on one sheet, with figures and memory lines.`,
  };
}

export default async function Page({ params, searchParams }: Props) {
  const sheet = sheetInfo((await params).key);
  if (!sheet) notFound();
  const practise = wallExams().flatMap((exam) => {
    const chapter = exam.chapters.find((c) => sheetKey(c.id) === sheet.key);
    return chapter ? [{ label: exam.label, href: chapter.href }] : [];
  });
  // Opened from an exam, the sheet leads back to that exam and on to its chapters only.
  const from = (await searchParams).exam;
  const exams = sheetExams();
  const exam = typeof from === "string" && Object.hasOwn(exams, from) && exams[from]!.keys.includes(sheet.key) ? from : null;
  const all = sheetList().filter((s) => s.subject === sheet.subject && (!exam || exams[exam]!.keys.includes(s.key)));
  const at = all.findIndex((s) => s.key === sheet.key);
  const beside = [all[at - 1], all[at + 1]];
  return (
    <div className="sheet-page space-y-6">
      <PageHeader title={sheet.name} drawing sketch={<ChapterSketch id={sheet.key} subject={sheet.subject} />} back={{ href: `/formulas?${exam ? `exam=${exam}&` : ""}subject=${sheet.subject}`, label: `${subjectLabel(sheet.subject)} ${sheetWord(sheet.subject, true).toLowerCase()}` }}>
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
      <FormulaSheet id={sheet.key} title={sheet.name} subject={sheet.subject} notes={sheet.notes} />
      <nav aria-label="Other sheets" className="sheet-tools flex justify-between gap-6">
        {beside.map((s, i) =>
          s ? (
            <Link key={s.key} href={`/formulas/${s.key}${exam ? `?exam=${exam}` : ""}`} className={`link inline-flex min-h-11 flex-col ${i ? "ml-auto text-right" : ""}`}>
              <span className="text-sm font-normal text-muted">{i ? "Next" : "Before"}</span>
              {s.name}
            </Link>
          ) : null,
        )}
      </nav>
    </div>
  );
}
