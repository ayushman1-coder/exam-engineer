import Link from "next/link";
import { OmrSheet, type SheetBubble, type SheetRow } from "@/components/OmrSheet";
import { DailyQuestion } from "@/components/DailyQuestion";
import { ResumeLink } from "@/components/ResumeLink";
import { MotionButton, SubjectDrawing } from "@/components/drawings/SubjectDrawing";
import { Sketch, SUBJECT_SKETCH } from "@/components/Sketch";
import { StreakLine } from "@/components/StudyDays";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import dailyIds from "@/lib/daily-questions.json";
import { bitsatChapterPages, bitsatPapers } from "@/lib/bitsat";
import { catalogChapters, catalogPaperList } from "@/lib/catalog";
import { count, subjectLabel } from "@/lib/labels";
import { ndaChapterPages } from "@/lib/nda";
import { neetChapters, neetPapers } from "@/lib/neet";

function sheetRows(): SheetRow[] {
  const main = catalogPaperList({});
  const advanced = advancedPapers();
  const neet = neetPapers();
  const bitsat = bitsatPapers();
  const years = [...new Set([...main, ...advanced, ...neet].map((p) => p.year))].sort((a, b) => b - a);
  return years.map((year) => {
    const inMain = main.filter((p) => p.year === year);
    const inNeet = neet.filter((p) => p.year === year);
    const inBitsat = bitsat.find((p) => p.patternYear === year);
    const paper = (n: number): SheetBubble => {
      const p = advanced.find((x) => x.year === year && x.paper === n);
      return p
        ? { mark: String(n), name: `JEE Advanced ${year} Paper ${n}`, href: `/advanced/${p.id}`, ids: [p.id], kind: "device" }
        : null;
    };
    return {
      year,
      bubbles: [
        inMain.length
          ? { mark: "M", name: `JEE Main ${year}`, href: `/years/${year}`, ids: inMain.map((p) => p.id), kind: "main" }
          : null,
        paper(1),
        paper(2),
        inNeet.length
          ? {
              mark: "N",
              name: `NEET ${year}`,
              href: inNeet.length === 1 ? `/neet/${inNeet[0]!.id}` : `/neet#y${year}`,
              ids: inNeet.map((p) => p.id),
              kind: "device",
            }
          : null,
        inBitsat ? { mark: "B", name: inBitsat.title, href: `/bitsat/${inBitsat.id}`, ids: [inBitsat.id], kind: "device" } : null,
      ],
    };
  });
}

type ChapterExam = "main" | "advanced" | "neet" | "bitsat" | "nda";

function chapterCount(exam: ChapterExam, subject: string) {
  if (exam === "main") return catalogChapters(subject).length;
  if (exam === "advanced") return advancedChapters().filter((c) => c.subject === subject).length;
  const chapters = { neet: neetChapters, bitsat: bitsatChapterPages, nda: ndaChapterPages }[exam]();
  return chapters.filter((c) => c.subject === subject).length;
}

function subjects() {
  const set = (exam: ChapterExam, subject: string, href: string, label: string) => ({
    href,
    label,
    note: count(chapterCount(exam, subject), "chapter"),
  });
  return [
    {
      key: "physics",
      links: [
        set("main", "physics", "/chapters?subject=physics", "JEE Main"),
        set("advanced", "physics", "/advanced/chapters?subject=physics", "JEE Advanced"),
        set("neet", "physics", "/neet/chapters?subject=physics", "NEET"),
        set("bitsat", "physics", "/bitsat/chapters?subject=physics", "BITSAT"),
        set("nda", "physics", "/nda/chapters?subject=physics", "NDA"),
      ],
    },
    {
      key: "chemistry",
      links: [
        set("main", "chemistry", "/chapters?subject=chemistry", "JEE Main"),
        set("advanced", "chemistry", "/advanced/chapters?subject=chemistry", "JEE Advanced"),
        set("neet", "chemistry", "/neet/chapters?subject=chemistry", "NEET"),
        set("bitsat", "chemistry", "/bitsat/chapters?subject=chemistry", "BITSAT"),
        set("nda", "chemistry", "/nda/chapters?subject=chemistry", "NDA"),
      ],
    },
    {
      key: "mathematics",
      links: [
        set("main", "mathematics", "/chapters?subject=mathematics", "JEE Main"),
        set("advanced", "mathematics", "/advanced/chapters?subject=mathematics", "JEE Advanced"),
        set("bitsat", "mathematics", "/bitsat/chapters?subject=mathematics", "BITSAT"),
        set("nda", "mathematics", "/nda/chapters?subject=mathematics", "NDA"),
      ],
    },
    {
      key: "biology",
      links: [
        set("neet", "botany", "/neet/chapters?subject=botany", "NEET Botany"),
        set("neet", "zoology", "/neet/chapters?subject=zoology", "NEET Zoology"),
        { href: "/neet", label: "NEET papers", note: count(neetPapers().length, "paper") },
      ],
    },
  ];
}

export default function HomePage() {
  const sum = (list: Array<{ questions?: number; question_count?: number }>) =>
    list.reduce((n, p) => n + (p.questions ?? p.question_count ?? 0), 0);
  const total = sum(catalogPaperList({})) + sum(advancedPapers()) + sum(neetPapers());

  const list = subjects();

  return (
    <div className="space-y-20">
      <section className="board bleed relative -mt-8 grid items-center gap-x-14 gap-y-12 pt-12 pb-22 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:pt-16 lg:pb-26">
        <div className="space-y-6">
          <h1 className="text-[clamp(2.4rem,1.6rem+2.6vw,3.6rem)] leading-[1.03] font-extrabold tracking-[-0.038em]">
            Every question JEE and NEET have asked, ready to practise.
          </h1>
          <p className="max-w-[44ch] text-lg text-muted">
            {total.toLocaleString("en-IN")} questions from JEE Main, JEE Advanced and NEET papers, each with a worked solution.
            Practise one chapter, or sit a full paper against the clock. Free, with no sign-up. There are also practice papers for{" "}
            <Link href="/bitsat" className="link">
              BITSAT
            </Link>{" "}
,{" "}
            <Link href="/nda" className="link">
              NDA
            </Link>{" "}
            and{" "}
            <Link href="/ssc" className="link">
              SSC CGL and CHSL
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="#papers" className="btn btn-primary px-5">
              Choose a paper
            </Link>
            <Link href="/custom-test" className="btn btn-secondary px-5">
              Make your own test
            </Link>
          </div>
          <StreakLine />
          <ResumeLink />
        </div>
        <div className="lg:border-l-2 lg:border-dashed lg:border-[color-mix(in_oklab,var(--fg)_16%,transparent)] lg:pl-12">
          <DailyQuestion ids={dailyIds} />
        </div>
        <div aria-hidden className="ledge-items">
          <span className="duster" />
          <span className="stick" />
          {list.map((s) => (
            <span key={s.key} data-tone={s.key} className="stick" />
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h2 className="text-[1.9375rem] tracking-[-0.025em]">Start with a subject</h2>
            <p className="mt-1 text-muted">Questions from every year, sorted by chapter.</p>
          </div>
          <MotionButton />
        </div>
        <ul className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((s) => (
            <li key={s.key} data-tone={s.key} className="flex flex-col">
              <div data-tone={s.key} className="board flex min-h-56 flex-col items-center justify-center rounded-lg px-4 pt-4 pb-2 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15),0_6px_0_-2px_#a0703f]">
                <SubjectDrawing subject={s.key} className="h-36 self-center">
                  <Sketch name={SUBJECT_SKETCH[s.key]!} className="h-36 self-center" />
                </SubjectDrawing>
              </div>
              <h3 className="mt-5 text-[1.5625rem] font-extrabold tracking-[-0.025em] text-tone">{subjectLabel(s.key)}</h3>
              <ul className="mt-2 border-t border-border">
                {s.links.map((l) => (
                  <li key={l.href} className="border-b border-rule">
                    <Link href={l.href} className="group flex min-h-12 items-center justify-between gap-3 font-semibold">
                      <span className="underline decoration-transparent decoration-2 underline-offset-4 group-hover:decoration-[var(--tone)]">{l.label}</span>
                      <span className="text-sm font-normal text-muted tabular-nums">{l.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section id="papers" className="scroll-mt-24">
        <h2 className="text-[1.9375rem] tracking-[-0.025em]">Every paper on one answer sheet</h2>
        <p className="mt-1 mb-6 text-muted">Fill a bubble to open that paper. It stays filled once you have started it. The BITSAT
          papers are practice papers on each year’s pattern.</p>
        <OmrSheet rows={sheetRows()} />
      </section>
    </div>
  );
}
