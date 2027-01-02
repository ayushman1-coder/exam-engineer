import { gunzipSync } from "node:zlib";
import { advancedChapters, advancedPapers } from "@/lib/advanced";
import { bitsatChapterPages, bitsatPapers } from "@/lib/bitsat";
import { catalogChapters, catalogYears, readAssetFile, readLocalFile } from "@/lib/catalog";
import { chapterLabel } from "@/lib/labels";
import { ndaChapterPages, ndaYears } from "@/lib/nda";
import { neetChapters, neetPapers } from "@/lib/neet";
import type { SuggestChapter, SuggestData, SuggestPaper } from "@/lib/suggest";

export const dynamic = "force-static";

/** "neet-physics-current-electricity" and "physics:current-electricity" → "current-electricity" */
const topicOf = (id: string) =>
  id
    .replace(":", "-")
    .replace(/^(neet|bitsat|nda)-/, "")
    .replace(/^(physics|chemistry|mathematics|bio|biology|botany|zoology|english|general-science|history-and-polity|geography|current-affairs|logical-reasoning)-/, "")
    .replace(/^thermodynamics-c$/, "thermodynamics");

const WORDS = "search/suggest.json.gz";

/** One list for the search box, made at build time and the same for everyone. What a visitor types is not sent here. */
export async function GET() {
  const file = (await readLocalFile(WORDS)) ?? (await readAssetFile(WORDS));
  if (!file) throw new Error(`Search file not found: ${WORDS}`);

  const chapters: SuggestChapter[] = [
    ...["physics", "chemistry", "mathematics"].flatMap((subject) =>
      catalogChapters(subject).map((c) => ({
        exam: "main" as const,
        subject,
        name: chapterLabel(c.name),
        topic: topicOf(c.id),
        href: `/chapters/${encodeURIComponent(c.id)}`,
      })),
    ),
    ...advancedChapters().map((c) => ({
      exam: "advanced" as const,
      subject: c.subject,
      name: c.name,
      topic: topicOf(c.id),
      href: `/advanced/chapters/${c.id}/practice`,
    })),
    ...neetChapters().map((c) => ({ exam: "neet" as const, subject: c.subject, name: c.name, topic: topicOf(c.id), href: `/neet/chapters/${c.id}` })),
    ...bitsatChapterPages().map((c) => ({ exam: "bitsat" as const, subject: c.subject, name: c.name, topic: topicOf(c.id), href: `/bitsat/chapters/${c.id}` })),
    ...ndaChapterPages().map((c) => ({ exam: "nda" as const, subject: c.subject, name: c.name, topic: topicOf(c.id), href: `/nda/chapters/${c.id}` })),
  ];
  const papers: SuggestPaper[] = [
    ...catalogYears().map((y) => ({ exam: "main" as const, name: `JEE Main ${y.year}`, href: `/years/${y.year}` })),
    ...advancedPapers().map((p) => ({
      exam: "advanced" as const,
      name: `JEE Advanced ${p.year} Paper ${p.paper}`,
      href: `/advanced/${p.id}`,
    })),
    ...neetPapers().map((p) => ({ exam: "neet" as const, name: p.title, href: `/neet/${p.id}` })),
    ...bitsatPapers().map((p) => ({ exam: "bitsat" as const, name: p.title, href: `/bitsat/${p.id}` })),
    ...ndaYears().map((y) => ({ exam: "nda" as const, name: `NDA ${y}`, href: `/nda/years/${y}` })),
    { exam: "ssc", name: "SSC CGL papers", href: "/ssc" },
    { exam: "ssc", name: "SSC CHSL papers", href: "/ssc?exam=chsl" },
  ];
  const data: SuggestData = { words: JSON.parse(gunzipSync(file).toString("utf8")) as string[], chapters, papers };
  return Response.json(data, { headers: { "Cache-Control": "public, max-age=3600" } });
}
