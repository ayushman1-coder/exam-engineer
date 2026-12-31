# Exam Engineer

[![CI](https://github.com/ayushman1-coder/exam-engineer/actions/workflows/ci.yml/badge.svg)](https://github.com/ayushman1-coder/exam-engineer/actions/workflows/ci.yml)

A practice platform for **JEE Main**, **JEE Advanced** and **NEET** previous-year questions, **NDA** and **SSC CGL and CHSL** papers and **BITSAT** practice papers, with timed tests, worked solutions and performance analytics.

**Live site:** https://exam-engineer.ayushmany845.workers.dev

## Features

- **JEE Main** – practice by year or by chapter in Physics, Chemistry and Mathematics
- **JEE Advanced** – Paper 1 and Paper 2 from 2007 to 2026, chapter-wise practice, and timed tests that use each year's marking scheme
- **NEET and AIPMT** – year-wise papers in practice and test mode
- **BITSAT** – an original full-length practice paper on the pattern of every year since 2005, and practice by chapter
- **NDA** – every Mathematics and General Ability paper from 2009 to 2026 and four original practice papers, by year or by chapter, with a solution for every question. Answers follow the UPSC key where one is published. The few questions with a printing mistake are corrected, and a note says what was changed
- **Custom tests** – from any exam or a mix, SSC CGL and SSC CHSL included, by subject, chapter, year and question type
- **Search** – every question of every exam, by the words in it, in Hindi too for SSC
- **Full screen** – for any paper or test
- **Progress** – bookmarks, revision, history and analytics, kept in the browser
- **No sign-up** – visitors practise in a guest session and can download or delete their progress

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js (App Router), React, TypeScript |
| Styling | Tailwind CSS |
| Math | KaTeX |
| Database | None needed. PostgreSQL is optional |
| Hosting | Cloudflare Workers through OpenNext |

## Getting started

You need Node.js 22 or newer.

```bash
git clone https://github.com/ayushman1-coder/exam-engineer.git
cd exam-engineer
npm ci
npm run dev   # http://localhost:3850
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without output |
| `npm test` | Run the security tests against a running preview |
| `npm run build` | Build the app, then migrate and seed if `DATABASE_URL` is set |
| `npm run preview` | Build and run the Cloudflare Worker locally |

## Project structure

```
src/app/          Pages and API routes
src/components/   Interface components
src/lib/          Data access, marking, guest sessions, shared types
migrations/       SQL schema migrations
scripts/          Seed and build scripts
seed/             Question bank, paper packs and figures
tests/            Security tests
docs/             Security, privacy, database and deployment documents
```

## Design system

The look comes from the coaching classroom: a green chalkboard with coloured chalk, and a notebook under it. Tokens and shared classes are in `src/app/globals.css`.

- **Board** (`.board`) holds the menu and the top of every page in both themes
- **Marigold** (`--brand-fill`) is for the main action
- Every subject and every exam has one colour. Set `data-tone="physics"` on an element and use `text-tone`, `bg-tone` or `bg-tone-tint` inside it
- Green and red mean correct and wrong, nothing else
- `src/components/Sketch.tsx` draws the chalk diagrams with rough.js, on the server only
- Archivo is the typeface. Kalam is only for writing on the board. Icons come from Lucide
- `src/components/ui/` holds page headers, tabs, dialogs and loading states
- `src/components/ExamFrame.tsx` is the question screen of every exam

## Configuration

Copy `.env.example` to `.env.local` for local settings. Never commit real values.

| Variable | Purpose |
|---|---|
| `APP_URL`, `PUBLIC_APP_ORIGIN` | Public address of the site, used for cross-site request checks |
| `APP_ALLOWED_ORIGINS` | Extra allowed origins, separated by commas |
| `DATABASE_URL` | Postgres connection string for saved history, bookmarks and analytics |
| `PYQ_TESTING_MODE` | Turns guest limits off when set to `1`, `true`, `on` or `yes`. Leave unset in production |

Without `DATABASE_URL`, papers and chapters load from the built-in catalog. Progress is kept in the visitor's browser.

## Deployment

Cloudflare Workers Builds deploys every push to `main`.

| Setting | Value |
|---|---|
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler deploy` |

Set the variables above in the Cloudflare dashboard. Store `DATABASE_URL` as an encrypted secret.

## Data

- `seed/bank.json.gz` – JEE Main question bank
- `seed/overlays/` – corrections and solutions applied over the bank
- `seed/catalog/` – catalog generated from the two above by `scripts/build-catalog.mjs`
- `seed/advanced/papers/`, `seed/neet/papers/`, `seed/bitsat/papers/`, `seed/nda/papers/` – one pack per paper
- `seed/assets-critical/` – figures, copied to `public/assets` during the build

## Security

See [SECURITY.md](SECURITY.md) to report a vulnerability, and [the audit](docs/SECURITY_AUDIT.md) for what was checked.

- [Threat model](docs/THREAT_MODEL.md)
- [Security test report](docs/SECURITY_TEST_REPORT.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Privacy and data map](docs/PRIVACY_DATA_MAP.md)
- [Environment setup](docs/ENVIRONMENT_SETUP.md)
- [Cloudflare deployment](docs/CLOUDFLARE_DEPLOYMENT_GUIDE.md)
- [Launch checklist](docs/LAUNCH_CHECKLIST.md)
- [Policy drafts](docs/policies)

## License

The code is released under the [MIT License](LICENSE).

The licence covers the code only. Exam names, question papers, answer keys, figures and other third-party material in `seed/` and `public/` belong to their respective owners and are not covered by it.
