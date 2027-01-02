import Link from "next/link";
import { ExamRegister, type ExamRow } from "@/components/ExamRegister";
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
import { ndaChapterPages, ndaPapers } from "@/lib/nda";
import { neetChapters, neetPapers } from "@/lib/neet";
import { sheetList } from "@/lib/sheets";
import { sscPapers } from "@/lib/ssc";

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
              href: inNeet.length === 1 ? `/neet/${inNeet[0]!.id}` : `/neet/years/${year}`,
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
  const sheets = sheetList();
  const sheetLink = (subject: string) => ({
    href: `/formulas?subject=${subject}`,
    label: "Formula sheets",
    note: count(sheets.filter((s) => s.subject === subject).length, "chapter"),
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
        sheetLink("physics"),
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
        sheetLink("chemistry"),
      ],
    },
    {
      key: "mathematics",
      links: [
        set("main", "mathematics", "/chapters?subject=mathematics", "JEE Main"),
        set("advanced", "mathematics", "/advanced/chapters?subject=mathematics", "JEE Advanced"),
        set("bitsat", "mathematics", "/bitsat/chapters?subject=mathematics", "BITSAT"),
        set("nda", "mathematics", "/nda/chapters?subject=mathematics", "NDA"),
        sheetLink("mathematics"),
      ],
    },
    {
      key: "biology",
      links: [
        set("neet", "botany", "/neet/chapters?subject=botany", "NEET Botany"),
        set("neet", "zoology", "/neet/chapters?subject=zoology", "NEET Zoology"),
        { href: "/neet", label: "NEET papers", note: count(neetPapers().length, "paper") },
        sheetLink("biology"),
      ],
    },
  ];
}

function examRows(): ExamRow[] {
  const row = (
    papers: Array<{ year?: number | null; questions?: number; question_count?: number }>,
    rest: Omit<ExamRow, "papers" | "questions" | "years"> & { years?: string },
  ): ExamRow => {
    const years = papers.flatMap((p) => (p.year ? [p.year] : []));
    return {
      years: `${Math.min(...years)} to ${Math.max(...years)}`,
      ...rest,
      papers: papers.length,
      questions: papers.reduce((n, p) => n + (p.questions ?? p.question_count ?? 0), 0),
    };
  };
  const pattern = bitsatPapers().flatMap((p) => (p.patternYear ? [p.patternYear] : []));
  return [
    row(catalogPaperList({}), {
      key: "main",
      drawing: "physics-ray-optics",
      name: "JEE Main",
      about: "By date and shift. It was called AIEEE until 2012.",
      papersHref: "/years",
      chaptersHref: "/chapters",
    }),
    row(advancedPapers(), {
      key: "advanced",
      drawing: "physics-laws-of-motion",
      name: "JEE Advanced",
      about: "Paper 1 and Paper 2, with the marking of each year.",
      papersHref: "/advanced",
      chaptersHref: "/advanced/chapters",
    }),
    row(neetPapers(), {
      key: "neet",
      drawing: "biology-helix",
      name: "NEET",
      about: "NEET (UG) and the AIPMT papers before it.",
      papersHref: "/neet",
      chaptersHref: "/neet/chapters",
    }),
    row(ndaPapers().filter((p) => p.year), {
      key: "nda",
      drawing: "geography",
      name: "NDA",
      about: "Mathematics and the General Ability Test, twice a year.",
      papersHref: "/nda",
      chaptersHref: "/nda/chapters",
    }),
    row(sscPapers(), {
      key: "ssc",
      drawing: "logical-reasoning",
      name: "SSC",
      about: "CGL and CHSL, shift by shift. Most can be read in Hindi too.",
      papersHref: "/ssc",
    }),
    row(bitsatPapers(), {
      key: "bitsat",
      drawing: "chemistry-alcohols-phenols-and-ethers",
      name: "BITSAT",
      years: `Patterns of ${Math.min(...pattern)} to ${Math.max(...pattern)}`,
      about: "Original practice papers: BITS Pilani does not release its own.",
      papersHref: "/bitsat",
      chaptersHref: "/bitsat/chapters",
    }),
  ];
}

export default function HomePage() {
  const list = subjects();
  const exams = examRows();
  const real = exams.filter((e) => e.key !== "bitsat").reduce((n, e) => n + e.questions, 0);

  return (
    <div className="space-y-20">
      <section className="board bleed relative -mt-8 grid items-center gap-x-14 gap-y-12 pt-10 pb-22 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:pt-16 lg:pb-26">
        <div className="space-y-6">
          <h1 className="text-[clamp(2.4rem,1.6rem+2.6vw,3.6rem)] leading-[1.03] font-extrabold tracking-[-0.038em]">
            Practise real exam papers, one question at a time.
          </h1>
          <p className="max-w-[44ch] text-lg text-muted">
            {real.toLocaleString("en-IN")} questions from the papers of JEE Main, JEE Advanced, NEET, NDA and SSC. Work through one
            chapter, or sit a full paper against the clock. Free, with no sign-up.
          </p>
          <div className="flex flex-wrap gap-2 pt-1 sm:gap-3">
            <Link href="#exams" className="btn btn-primary px-3 max-sm:text-[0.9375rem] sm:px-5">
              Choose your exam
            </Link>
            <Link href="/custom-test" className="btn btn-secondary px-3 max-sm:text-[0.9375rem] sm:px-5">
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

      <section id="exams" className="scroll-mt-24">
        <h2 className="mb-6 text-[1.9375rem] tracking-[-0.025em]">Choose your exam</h2>
        <ExamRegister rows={exams} />
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h2 className="text-[1.9375rem] tracking-[-0.025em]">Or start with a subject</h2>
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
        <h2 className="text-[1.9375rem] tracking-[-0.025em]">Your answer sheet, year by year</h2>
        <p className="mt-1 mb-6 max-w-[68ch] text-muted">
          One bubble for each JEE, NEET and BITSAT paper. It fills in once you have started that paper. NDA and SSC papers are on
          their own pages, for <Link href="/nda" className="link">NDA</Link> and <Link href="/ssc" className="link">SSC</Link>.
        </p>
        <OmrSheet rows={sheetRows()} />
      </section>
    </div>
  );
}
