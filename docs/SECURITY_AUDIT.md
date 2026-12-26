# Security audit

Date: 26 December 2026. Scope: this repository and, read-only, the live site. The checks follow the topics of OWASP ASVS 5.0 that apply to a site without accounts. This is a code review with automated tests. It is not a penetration test or a certification.

## How the site works

- Next.js on Cloudflare Workers through OpenNext. A push to `main` deploys.
- **No accounts, no admin pages, no uploads, no email.**
- **No database in production.** Questions come from packed files in the Worker's assets. PostgreSQL is supported in the code but not connected.
- Progress is kept in the visitor's browser. One random session cookie (`pyq_guest_id`) marks the owner of a JEE Main attempt.
- The server marks every answer.

## Secrets

No real key, token, password or private key was found in:

- every text file version on every branch (760 versions)
- every compressed data file version (10,226)
- pull request titles, descriptions and comments

The scanners were first proved on planted fake keys. The only match is the `USER:PASSWORD` example in `.env.example`. Images were not searched for text. GitHub secret scanning and push protection are on.

## Findings fixed in this change

| # | Severity | Finding | Where | Fix |
|---|---|---|---|---|
| 1 | Medium | A made-up paper id could read another question file. For JEE Advanced files the reply held the answers, even in a timed test. Only question data was in reach. | `POST /api/attempts`, `src/lib/catalog.ts` | Ids must exist in the index before a file is opened |
| 2 | Low | Attempts were sent to the browser with the session id, which the HTTP-only cookie is meant to hide from scripts. | `/api/attempts/*` | The id is removed. The owner always comes from the cookie |
| 3 | Low | An attempt sent back by the browser was not validated. | `src/lib/catalog-attempts.ts` | Strict schema with size limits |
| 4 | Low | Request bodies had no size limit, and one request could unpack every chapter. | All `POST` routes | 64 KB, or 512 KB for a whole attempt. At most 10 chapters |
| 5 | Low | No limit on floods of API requests. | All of `/api` | 1,200 requests a minute for each address, in each Cloudflare location |
| 6 | Low | 16 API routes were not used by any page. | `analytics`, `meta`, `papers`, `questions`, `recommendations`, `saved-tests` | Removed |
| 7 | Low | The content security policy did not limit where scripts, images and connections come from. | `next.config.ts` | Same-origin policy |
| 8 | Low | Personal replies had no cache header. | `src/lib/http.ts` | `private, no-store` |
| 9 | Low | A setting could switch off certificate checks for the database. | `src/lib/db.ts`, `scripts/` | Removed |
| 10 | Info | An unknown chapter or a malformed address gave a server error. | API | 400 |

Reliability problems found on the way, also fixed:

- Only 5 new visitors a minute could start from one address, which would block a classroom. Now 100.
- "Report a mistake" always failed on the live site, because there is no database. The button is hidden until reports can be saved.
- The import script needed private files that are not in this repository, and it loaded no questions. It is removed, and local development now uses the same built-in catalog as the live site.
- In dark mode the browser had to draw every page twice.

## Checked, no problem found

- **SQL injection:** values are passed as parameters.
- **Script injection:** question text is escaped before it becomes HTML, and KaTeX runs without trusted commands.
- **Cross-site requests:** routes that change something refuse requests from other sites. There are no CORS headers.
- **Other people's attempts:** another session gets "not found".
- **Forged scores:** marks sent by the browser are ignored.
- **Question files:** `/seed` and `/__catalog` cannot be opened, also not with encoded addresses.
- **Dependencies:** `npm audit` reports 0 known vulnerabilities.

## Remaining risks

- Practice mode shows answers by design, and this public repository holds the full answer key. Timed tests are for honest self-practice, not for ranking or prizes.
- An attempt lives in the browser, so its timer can be changed there. Do not build a leaderboard on it.
- The script policy still allows inline scripts, because Next.js needs them on static pages.
- `main` is not protected on GitHub: anyone with write access can deploy.
- Some worked solutions come from other websites. See "Content" in [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).
- No website is free of risk. Repeat this review when accounts, a database or uploads are added.
