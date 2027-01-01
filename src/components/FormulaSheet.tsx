import katex from "katex";
import { Fragment } from "react";
import SHEETS from "@/content/sheets.json";

type Row =
  | { label: string; tex: string; note?: string; top?: number }
  | { label: string; say: string; note?: string; top?: number }
  | { fact: string }
  | { trick: string; means: string }
  | { figure: string; caption: string };
type Part = { title: string; rows: Row[] };

const made = new Map<string, string>();
/** Every formula was checked by scripts/build-sheets.mjs, so none of them fails here. */
function Tex({ children }: { children: string }) {
  let html = made.get(children);
  if (!html) made.set(children, (html = katex.renderToString(children, { throwOnError: false, strict: "ignore" })));
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Text with $formulas$, *slanted* and **heavy** words. */
function Prose({ children }: { children: string }) {
  return children.split("$").map((s, i) =>
    i % 2 ? (
      <Tex key={i}>{s}</Tex>
    ) : (
      <Fragment key={i}>
        {s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((w, n) =>
          n % 2 === 0 ? w : w.startsWith("**") ? <strong key={n}>{w.slice(2, -2)}</strong> : <em key={n}>{w.slice(1, -1)}</em>,
        )}
      </Fragment>
    ),
  );
}

function SheetRow({ row }: { row: Row }) {
  if ("tex" in row)
    return (
      <div className="sheet-row">
        <span className="sheet-label">
          <Prose>{row.label}</Prose>
        </span>
        <span className="sheet-tex">
          {row.top ? (
            <mark>
              <Tex>{row.tex}</Tex>
            </mark>
          ) : (
            <Tex>{row.tex}</Tex>
          )}
        </span>
        {row.note ? (
          <span className="sheet-note">
            <Prose>{row.note}</Prose>
          </span>
        ) : null}
      </div>
    );
  if ("say" in row)
    return (
      <div className="sheet-row">
        <span className="sheet-label">
          <Prose>{row.label}</Prose>
        </span>
        <span className="sheet-say">
          {row.top ? (
            <mark>
              <Prose>{row.say}</Prose>
            </mark>
          ) : (
            <Prose>{row.say}</Prose>
          )}
        </span>
        {row.note ? (
          <span className="sheet-note">
            <Prose>{row.note}</Prose>
          </span>
        ) : null}
      </div>
    );
  if ("fact" in row)
    return (
      <p className="sheet-fact">
        <Prose>{row.fact}</Prose>
      </p>
    );
  if ("trick" in row)
    return (
      <p className="sticky-note">
        <b>
          <Prose>{row.trick}</Prose>
        </b>
        <span>
          <Prose>{row.means}</Prose>
        </span>
      </p>
    );
  return (
    <figure className="sheet-figure">
      <svg viewBox="0 0 240 150" aria-hidden>
        <use href={`/figures/${row.figure}.svg#f`} />
      </svg>
      <figcaption>
        <Prose>{row.caption}</Prose>
      </figcaption>
    </figure>
  );
}

/** The sheet of one chapter, written like a page of a good notebook. */
export function FormulaSheet({ id, title, subject, notes }: { id: string; title: string; subject: string; notes?: boolean }) {
  const parts = (SHEETS as Record<string, Part[]>)[id] ?? [];
  return (
    <article data-tone={subject} className="formula-sheet" aria-label={`${title}: ${notes ? "short notes" : "formulas"}`}>
      <p className="sheet-print-title">
        {title} <span>Every PYQ</span>
      </p>
      <div className="sheet-columns">
        {parts.map((part, i) => (
          <section key={i}>
            {/* The heading stays with the first line under it when a column ends. */}
            <div className="sheet-keep">
              <h2>
                <Prose>{part.title}</Prose>
              </h2>
              {part.rows.slice(0, 1).map((row, n) => (
                <SheetRow key={n} row={row} />
              ))}
            </div>
            {part.rows.slice(1).map((row, n) => (
              <SheetRow key={n} row={row} />
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}
