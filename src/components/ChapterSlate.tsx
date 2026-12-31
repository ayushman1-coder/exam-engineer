import { chapterDrawing } from "@/lib/chapter-drawing";

/** A small slate with the chapter's own chalk drawing. Decoration beside a name, so it has no alt text. */
export function ChapterSlate({ id, className = "", dim = false }: { id: string; className?: string; dim?: boolean }) {
  const name = chapterDrawing(id);
  return (
    <span aria-hidden className={`slate ${className}`} data-dim={dim || undefined}>
      {name ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/chalk/${name}.svg`} alt="" loading="lazy" decoding="async" width={340} height={224} />
      ) : null}
    </span>
  );
}
