# Architecture

Every PYQ is a Next.js app (App Router) that runs on Cloudflare Workers through OpenNext. Questions are files that are built into the Worker's assets. Progress stays in the visitor's browser. There are no accounts and there is no database in production.

## A question, step by step

1. The browser asks an API route for a paper, a chapter or a custom test.
2. The Worker checks the id against an index, reads the question pack and removes answers and solutions.
3. The visitor's answer goes back to the Worker, which marks it and returns the result. In a timed test, results come only after the test is submitted.
4. The browser saves the progress in its own storage.

## Question data

| Path | Content |
|---|---|
| `seed/bank.json.gz` | JEE Main questions, by paper and by chapter |
| `seed/catalog/` | Index, packs and search list, built from the bank by `npm run catalog` |
| `seed/advanced/papers/` | JEE Advanced, one pack for each paper |
| `seed/neet/papers/` | NEET and AIPMT, one pack for each paper |
| `seed/bitsat/papers/`, `seed/nda/papers/`, `seed/ssc/papers/` | BITSAT, NDA and SSC, one pack for each paper |
| `seed/assets-critical/` | Figures of all exams |
| `src/lib/*-index.json`, `src/lib/*-chapters.json` | Lists of papers and chapters |

The build copies the figures to `public/assets/` and the packs to `public/__catalog/`. The packs hold answer keys, so `src/middleware.ts` refuses every request for `/seed` and `/__catalog`.

After a change to `seed/bank.json.gz`, run `npm run catalog` and commit both.

## Code

| Path | Purpose |
|---|---|
| `src/lib/catalog.ts` | Reads the JEE Main catalog |
| `src/lib/practice-papers.ts` | Reads the packs of BITSAT, NDA and SSC |
| `src/lib/marking.ts`, `src/lib/advanced-marking.ts` | Marking schemes |
| `src/lib/custom.ts` | Picks the questions of a custom test |
| `src/lib/guest.ts` | Guest session and same-origin check |
| `src/lib/http.ts` | Replies, size limits and cache rules of the API |
| `src/components/ExamFrame.tsx` | The question screen of every exam |

## Browser storage

| Key | Content |
|---|---|
| `exam-engineer-attempt:*` | JEE Main attempts, the newest 60 |
| `exam-engineer-*` (others) | Bookmarks, practice days, the daily question and settings |
| `advanced:v1:*` | Progress of all other exams and of custom tests |
| `custom:v1:sets` | Custom tests |
| `pyq_theme`, `question-lang` | Theme and question language |

The entries, the Worker and the repository keep the site's first name, `exam-engineer`. Renaming the entries would lose the progress of every visitor.

`/your-data` downloads these entries as one JSON file and restores it on another device. `src/lib/progress-file.ts` checks every entry of the file and adds it to what is already there, so a new kind of entry has to be added to it too. An attempt restored on a new device gets its own copy on the server, tied to the session of that device.

## Optional database

With `DATABASE_URL` set, JEE Main attempts, bookmarks and reports are saved in PostgreSQL. `npm run migrate` creates the tables from `migrations/`, and `npm run seed` loads the question bank. Personal rows belong to a guest session and are deleted with it.

## Design system

The look comes from the classroom: a green chalkboard with coloured chalk, and a notebook under it. Colours, sizes and shared classes are in `src/app/globals.css`.

- **Board** (`.board`) holds the menu and the top of every page
- **Marigold** (`--brand-fill`) marks the main action
- **One colour for each subject and exam.** Set `data-tone="physics"` on an element and use `text-tone`, `bg-tone` or `bg-tone-tint` inside it
- **Green and red** mean correct and wrong, and nothing else
- **Type:** Schibsted Grotesk for text, Kalam for writing on the board
- **Icons** come from Lucide. `src/components/Sketch.tsx` draws the chalk diagrams on the server
