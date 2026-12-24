# Exam Engineer

JEE Main and JEE Advanced previous-year question practice: year papers, chapter practice, custom tests, exam mode, bookmarks, and analytics — with typed text + LaTeX worked solutions where available.

## Features

- Practice by year or chapter (Physics, Chemistry, Mathematics)
- JEE Advanced (`/advanced`): Paper 1 and Paper 2 from 2007 to 2026, practice mode and a timed test with the marking of each year, and chapter-wise practice (`/advanced/chapters`)
- Custom tests and full exam simulation
- Instant practice feedback and answer keys after submit
- Bookmarks, revision, and performance analytics
- Guest sessions (no account required)

## Stack

- Next.js (App Router), TypeScript, Tailwind CSS
- PostgreSQL in production (`DATABASE_URL`)
- Local development uses PGlite (`.data/pglite`)
- KaTeX for math rendering

## Setup

```bash
npm install
npm run import   # load the question bank into the local database
npm run dev      # http://localhost:3850
```

Production build:

```bash
export DATABASE_URL=postgres://...
npm run build
npm start
```

## Production (Cloudflare)

Live site: **https://exam-engineer.ayushmany845.workers.dev**

Cloudflare Workers Builds deploys this app from GitHub. The production source is `ayushman1-coder/exam-engineer` on branch `main`. Pushes to `main` start a new production build.

| Setting | Value |
|---|---|
| Git repository | `ayushman1-coder/exam-engineer` |
| Production branch | `main` |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler deploy` |

`npm run build` only creates the Next.js output. Cloudflare needs the OpenNext build, which writes `.open-next/worker.js`.

In Cloudflare → Workers / Pages → Settings → Variables, set at least:

| Variable | Value |
|---|---|
| `APP_URL` | `https://exam-engineer.ayushmany845.workers.dev` |
| `PUBLIC_APP_ORIGIN` | `https://exam-engineer.ayushmany845.workers.dev` |
| `DATABASE_URL` | your Postgres connection string |

Year lists, chapter lists, papers, and practice can load from the built-in question catalog when Postgres is unavailable. Set `DATABASE_URL` when you want saved guest history, bookmarks, and analytics. After a database is connected, run migrate + seed once so those tables are filled.

JEE Advanced does not use the database: its progress is kept in the visitor's browser.

Optional environment variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string for saved history, bookmarks, and analytics |
| `APP_URL` / `PUBLIC_APP_ORIGIN` | Canonical public origin for CSRF checks |
| `APP_ALLOWED_ORIGINS` | Extra comma-separated allowed origins |
| `PYQ_TESTING_MODE` | Disable guest quotas when set (any value except `0` / `false` / `off`) |

## Data layout

- `seed/bank.json.gz` — question bank
- `seed/overlays/changed_questions.json` — solution / content overlay applied at seed time
- `seed/advanced/papers/` — one pack per JEE Advanced paper (questions, answers, solutions). The build copies them to `public/__catalog/advanced`, which visitors cannot open. The paper list is `src/lib/advanced-index.json`, the chapter of every question is in `src/lib/advanced-chapters.json` (the build makes one pack per chapter from it), and the figures are in `seed/assets-critical/advanced/`
- `seed/assets-critical/` — figure and option images (copied to `public/assets` on build/start)

## License

Private project files — retain your own license terms before redistributing the question content.
