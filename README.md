# Exam Engineer

JEE Main previous-year question practice: year papers, chapter practice, custom tests, exam mode, bookmarks, and analytics — with typed text + LaTeX worked solutions where available.

## Features

- Practice by year or chapter (Physics, Chemistry, Mathematics)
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

Optional environment variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (production) |
| `APP_URL` / `PUBLIC_APP_ORIGIN` | Canonical public origin for CSRF checks |
| `APP_ALLOWED_ORIGINS` | Extra comma-separated allowed origins |
| `PYQ_TESTING_MODE` | Disable guest quotas when set (any value except `0` / `false` / `off`) |

## Data layout

- `seed/bank.json.gz` — question bank
- `seed/overlays/changed_questions.json` — solution / content overlay applied at seed time
- `seed/assets-critical/` — figure and option images (copied to `public/assets` on build/start)

## License

Private project files — retain your own license terms before redistributing the question content.
