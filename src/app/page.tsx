import Link from "next/link";
import { OmrSheet, type SheetBubble, type SheetRow } from "@/components/OmrSheet";
import { ResumeLink } from "@/components/ResumeLink";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import { catalogChapters, catalogPaperList } from "@/lib/catalog";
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

export default function HomePage() {
  const sum = (list: Array<{ questions?: number; question_count?: number }>) =>
    list.reduce((n, p) => n + (p.questions ?? p.question_count ?? 0), 0);
  const total = sum(catalogPaperList({})) + sum(advancedPapers()) + sum(neetPapers());
  const chapters = [
    ...["physics", "chemistry", "mathematics"].map((s) => ({
      href: `/chapters?subject=${s}`,
      name: `JEE Main ${subjectLabel(s)}`,
      chapters: catalogChapters(s).length,
    })),
    { href: "/advanced/chapters", name: "JEE Advanced, all subjects", chapters: advancedChapters().length },
  ];

  return (
    <div className="space-y-14">
      <section className="grid gap-8 xl:grid-cols-[23rem_minmax(0,1fr)] xl:gap-10">
        <div className="space-y-5 xl:pt-4">
          <h1 className="text-[clamp(2.25rem,1.7rem+2.2vw,3.125rem)] leading-[1.08] font-extrabold">
            <span className="block">Fill a bubble.</span> <span className="block">Start a paper.</span>
          </h1>
          <p className="max-w-[46ch] text-lg">
            {total.toLocaleString("en-IN")} previous-year questions from JEE Main, JEE Advanced and NEET, with worked
            solutions. Practise at your own pace or sit the full paper against the clock.
          </p>
          <p className="max-w-[46ch]">
            Free to use, with no sign-up. Papers you have started stay filled in on this browser.
          </p>
          <ResumeLink />
        </div>
        <OmrSheet rows={sheetRows()} />
      </section>

      <section className="grid gap-10 md:grid-cols-2">
        <div>
          <h2>One chapter at a time</h2>
          <ul className="mt-3 -ml-3.5">
            {chapters.map((c) => (
              <li key={c.href}>
                <Link href={c.href} className="row">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-muted">{c.chapters} chapters</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Your own test</h2>
          <p className="mt-3 max-w-[46ch]">
            Pick the chapters and years you want to revise, set the number of questions and the time, and start.
          </p>
          <Link href="/custom-test" className="btn btn-primary mt-5">
            Build a custom test
          </Link>
        </div>
      </section>
    </div>
  );
}
