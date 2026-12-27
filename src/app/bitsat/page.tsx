import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { Sketch } from "@/components/Sketch";
import { PageHeader } from "@/components/ui/PageHeader";
import { BITSAT_YEAR_LINKS, bitsatPapers } from "@/lib/bitsat";
import { durationText } from "@/lib/duration";

export const metadata: Metadata = {
  title: "BITSAT practice — Exam Engineer",
  description: "Full-length BITSAT practice papers with solutions and a timed test, and links to previous-year papers by year.",
};

export default function BitsatPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="BITSAT" sketch={<Sketch name="stopwatch" />}>
        Practice papers on the BITSAT pattern: Physics, Chemistry, English, Logical Reasoning and Mathematics, with a
        solution to every question. Previous-year papers are linked below.
      </PageHeader>

      <section>
        <h2 className="text-2xl">Practice papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          The questions are original, written for this site. They did not come in a real BITSAT.
        </p>
        <ul className="grid gap-3 lg:grid-cols-2">
          {bitsatPapers().map((p) => (
            <li key={p.id} data-tone="bitsat" className="panel rounded-xl p-2">
              <Link href={`/bitsat/${p.id}`} className="row block">
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-sm text-muted">
                  {p.questions} questions, {p.marks} marks, {durationText(p.durationSeconds)}
                </span>
                <PaperProgress id={p.id} total={p.questions} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl">Previous-year papers</h2>
        <p className="mt-1 mb-4 max-w-[65ch]">
          Each year opens on SelfStudys, a separate website, in a new tab. BITSAT papers
          found online are usually put together from what students remember, so check any answer that looks wrong.
        </p>
        <ul data-tone="bitsat" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {BITSAT_YEAR_LINKS.map(({ year, href }) => (
            <li key={year}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`BITSAT ${year} papers on SelfStudys, opens in a new tab`}
                className="year flex min-h-14 items-center justify-between rounded-xl px-4 text-xl hover:underline"
              >
                {year}
                <ExternalLink aria-hidden size={18} />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
