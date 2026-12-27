import Link from "next/link";
import { OmrSheet, type SheetBubble, type SheetRow } from "@/components/OmrSheet";
import { DailyQuestion } from "@/components/DailyQuestion";
import { ResumeLink } from "@/components/ResumeLink";
import { MotionButton, SubjectDrawing } from "@/components/drawings/SubjectDrawing";
import { Sketch, SUBJECT_SKETCH } from "@/components/Sketch";
import { StreakLine } from "@/components/StudyDays";
import { advancedPapers } from "@/lib/advanced";
import dailyIds from "@/lib/daily-questions.json";
import { catalogPaperList } from "@/lib/catalog";
import { subjectLabel } from "@/lib/labels";
import { neetPapers } from "@/lib/neet";

function sheetRows(): SheetRow[] {
  const main = catalogPaperList({});
  const advanced = advancedPapers();
  const neet = neetPapers();
  const years = [...new Set([...main, ...advanced, ...neet].map((p) => p.year))].sort((a, b) => b - a);
  return years.map((year) => {
    const inMain = main.filter((p) => p.year === year);
    const inNeet = neet.filter((p) => p.year === year);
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
      ],
    };
  });
}

const SUBJECTS = [
  {
    key: "physics",
    links: [
      { href: "/chapters?subject=physics", label: "JEE Main chapters" },
      { href: "/advanced/chapters?subject=physics", label: "JEE Advanced chapters" },
      { href: "/neet/chapters?subject=physics", label: "NEET chapters" },
    ],
  },
  {
    key: "chemistry",
    links: [
      { href: "/chapters?subject=chemistry", label: "JEE Main chapters" },
      { href: "/advanced/chapters?subject=chemistry", label: "JEE Advanced chapters" },
      { href: "/neet/chapters?subject=chemistry", label: "NEET chapters" },
    ],
  },
  {
    key: "mathematics",
    links: [
      { href: "/chapters?subject=mathematics", label: "JEE Main chapters" },
      { href: "/advanced/chapters?subject=mathematics", label: "JEE Advanced chapters" },
    ],
  },
  {
    key: "biology",
    links: [
      { href: "/neet", label: "NEET papers" },
      { href: "/neet/chapters?subject=botany", label: "Botany chapters" },
      { href: "/neet/chapters?subject=zoology", label: "Zoology chapters" },
    ],
  },
];

export default function HomePage() {
  const sum = (list: Array<{ questions?: number; question_count?: number }>) =>
    list.reduce((n, p) => n + (p.questions ?? p.question_count ?? 0), 0);
  const total = sum(catalogPaperList({})) + sum(advancedPapers()) + sum(neetPapers());

  return (
    <div className="space-y-16">
      <section className="board bleed relative -mt-8 grid items-center gap-10 pt-10 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-14 lg:pb-20">
        <div className="space-y-5">
          <h1 className="text-[clamp(2.25rem,1.6rem+2.6vw,3.5rem)] leading-[1.06] font-extrabold">
            {total.toLocaleString("en-IN")} questions that really came in the exam
          </h1>
          <p className="max-w-[46ch] text-lg">
            JEE Main, JEE Advanced and NEET papers with worked solutions. Practise one chapter, or sit a full paper
            against the clock. Free, with no sign-up. Preparing for BITSAT?{" "}
            <Link href="/bitsat" className="link">
              Try a practice paper
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="#papers" className="btn btn-primary">
              Choose a paper
            </Link>
            <Link href="/custom-test" className="btn btn-secondary">
              Make your own test
            </Link>
          </div>
          <StreakLine />
          <ResumeLink />
        </div>
        <DailyQuestion ids={dailyIds} />
        <div aria-hidden className="chalks">
          <span />
          {SUBJECTS.map((s) => (
            <span key={s.key} data-tone={s.key} />
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <h2 className="text-2xl">Start with a subject</h2>
          <MotionButton />
        </div>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SUBJECTS.map((s) => (
            <li key={s.key} data-tone={s.key} className="flex flex-col rounded-xl bg-tone-tint p-5">
              <SubjectDrawing subject={s.key} className="h-36 self-center">
                <Sketch name={SUBJECT_SKETCH[s.key]!} className="h-36 self-center" />
              </SubjectDrawing>
              <h3 className="mt-3 text-xl text-tone">{subjectLabel(s.key)}</h3>
              <ul className="mt-1">
                {s.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4 hover:decoration-2">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section id="papers" className="scroll-mt-24">
        <h2 className="text-2xl">Every paper on one sheet</h2>
        <p className="mt-1 mb-5">Press a bubble to open that paper. It stays filled once you have started.</p>
        <OmrSheet rows={sheetRows()} />
      </section>
    </div>
  );
}
