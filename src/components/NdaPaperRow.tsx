import Link from "next/link";
import { PaperProgress } from "@/components/advanced/PaperProgress";
import { durationText } from "@/lib/duration";
import type { PracticePaperInfo } from "@/lib/practice-papers";

/** One NDA paper in a list. */
export function NdaPaperRow({ paper, name }: { paper: PracticePaperInfo; name: string }) {
  return (
    <li className="border-b border-rule">
      <Link href={`/nda/${paper.id}`} className="row block -mx-3 px-3">
        <span className="block font-semibold">{name}</span>
        <span className="block text-sm text-muted">
          {paper.questions} questions, {paper.marks} marks, {durationText(paper.durationSeconds)}
        </span>
        <PaperProgress id={paper.id} total={paper.questions} />
      </Link>
    </li>
  );
}
