# Exam Engineer

[![CI](https://github.com/ayushman1-coder/exam-engineer/actions/workflows/ci.yml/badge.svg)](https://github.com/ayushman1-coder/exam-engineer/actions/workflows/ci.yml)

A free practice site for Indian entrance and recruitment exams: previous-year papers, timed tests, worked solutions and progress tracking, with no sign-up.

**[Open the site](https://exam-engineer.ayushmany845.workers.dev)**

![Home page with the question of the day](docs/images/home.webp)

## What is in it

| Exam | Papers | Questions |
|---|---|---|
| JEE Main | 193 papers, 2009 to 2026, and 100 chapters | 16,560 by year, 17,078 by chapter |
| JEE Advanced | 40 papers, 2007 to 2026 | 2,298 |
| NEET and AIPMT | 28 papers, 2005 to 2026 | 4,959 |
| NDA | 70 papers, 2009 to 2026, and 4 practice papers | 9,990 |
| SSC CGL and CHSL | 483 papers, 2010 to 2026, in English and Hindi | Over 47,900 |
| BITSAT | 23 original practice papers | 3,330 |

Every question has a worked solution, except in some SSC CHSL papers, where solutions are being added.

## Features

- **Practice** by paper or by chapter, with the answer and its solution after each question
- **Timed tests** with the marking scheme of the paper
- **Custom tests** from one exam or several, by subject, chapter, year and question type
- **Search** in the questions of every exam, by the words in them, and in Hindi for SSC
- **Progress**: bookmarks, revision of wrong answers, history and analytics, kept in the browser, with a file to move it to another device
- **Any screen**: phone, tablet and desktop, light and dark, with a full-screen mode
- **Private**: no account, no adverts and no tracking. Visitors can download or delete their data

![A JEE Advanced question in practice mode](docs/images/practice.webp)

## Built with

Next.js, React and TypeScript, with Tailwind CSS for styling and KaTeX for formulas. It runs on Cloudflare Workers through OpenNext and needs no database.

## Getting started

You need Node.js 22 or newer.

```bash
git clone https://github.com/ayushman1-coder/exam-engineer.git
cd exam-engineer
npm ci
npm run dev
```

Then open http://localhost:3850. No settings are needed. The optional ones are listed in [Deployment](docs/DEPLOYMENT.md#settings).

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run lint` | Check the code style |
| `npm run typecheck` | Check the types |
| `npm run preview` | Build the site and run it as a Cloudflare Worker |
| `npm test` | Run the security tests against the preview |
| `npm run catalog` | Rebuild the JEE Main catalog after a change to its question bank |

## Project structure

```
src/app/          Pages and API routes
src/components/   Interface components
src/lib/          Question access, marking, sessions and shared types
seed/             Question papers and figures
scripts/          Build and import scripts
migrations/       Schema of the optional database
tests/            Security tests
docs/             Documentation
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the site works, its data and its design system
- [Deployment](docs/DEPLOYMENT.md): settings, releases and rollback
- [Privacy](docs/PRIVACY.md): what is stored, where and for how long
- [Security review](docs/SECURITY_REVIEW.md): threats, protection and tests
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md)

## License

The code is released under the [MIT License](LICENSE).

The licence covers the code only. Exam names, question papers, answer keys, figures and other third-party material in `seed/` and `public/` belong to their respective owners. Exam Engineer is an independent project. It is not run by, or linked to, any exam authority or coaching institute.
