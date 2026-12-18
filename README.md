# Exam Engineer

JEE Main previous-year question practice: year papers, chapter practice, custom tests, exam mode, and analytics — with typed text+LaTeX worked solutions where available.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PostgreSQL in production (`DATABASE_URL`)
- Local: PGlite in `.data/pglite`
- KaTeX, Recharts, jsPDF

## Quick start

```bash
npm install
npm run import    # load seed into local DB
npm run dev       # http://localhost:3850
```

Production-style:

```bash
npm run build
npm start
```

## Data

- `seed/bank.json.gz` — question bank
- `seed/repairs/all_subjects_changed_questions.json` — overlay with ready typed solutions (applied by `scripts/seed.mjs`)
- `seed/assets-critical/` — figure/option images (copied into `public/assets/` by `npm run extract-assets`)

Worked solutions appear only when present in the dataset, after practice feedback or a submitted/expired attempt.

## Notes

- Guest progress uses an anonymous cookie (no login in v1)
- Guest quotas stay on by default; unlimited practice needs `PYQ_TESTING_MODE`
