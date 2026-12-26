# Security test report

Date: 26 December 2026. All tests ran on the built Worker in the local Cloudflare runtime (`wrangler dev`), not on the live site, except where noted.

## Passed

**Automated** (`npm test`, 13 of 13, also in CI):

1. Security headers on pages
2. Question files cannot be opened, also with encoded addresses
3. No answers or session id in a timed JEE Main test before it is submitted, no early report, no second submit
4. No answers in JEE Advanced, NEET and custom papers
5. Session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`
6. One visitor cannot open, submit or take over another visitor's attempt
7. Requests from other sites are refused
8. Bad input gives a 4xx reply and no internal details: broken JSON, wrong types, huge lists, path tricks, SQL text, 200 KB bodies
9. Marks sent by the browser are ignored
10. A broken attempt cannot replace the real one
11. Personal replies are not cached
12. Deleting the session removes the cookie
13. A flood of requests gets 429

**In a browser** (Chrome, desktop light and phone dark): 21 pages without script errors, blocked files or sideways scrolling. JEE Main practice and timed test, PDF report, JEE Advanced practice, NEET timed test, download and delete of progress. An attempt saved in the format of the earlier version still opens.

**Database mode** (empty local PostgreSQL 16, all four migrations and the full question bank): a timed test held no answers, another session could not open or submit the attempt or see the report, and deleting the session removed its attempts, answers, bookmarks and reports. The 34,120 question rows did not change.

**Marking:** six custom tests, 541 questions from all exams, answered from the key. All got full marks.

**Secrets:** see [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

## Failed before the fixes

The same tests ran on the version before this change. Three failed because of missing protection: headers, session id in the reply, flood limit. The path trick was sent by hand to both versions: the old one returned JEE Advanced answers, the new one refuses.

## Not tested

| What | Why |
|---|---|
| Google sign-in, access between accounts, admin rights, email, Turnstile, D1 backup | Not built |
| Encrypted connection to a remote database | None is connected |
| The request limit on the real Cloudflare network | Only after deployment |
| Load, attacks from many addresses | Needs permission and a separate copy of the site |
| Independent penetration test | Not done |
| Safari, Firefox, screen readers | Not available here |
