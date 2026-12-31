# Security review

Last review: 31 December 2026. It covers the code, the question data, the Git history and the dependencies, and follows the topics of OWASP ASVS 5.0 that apply to a site without accounts. It is a code review with automated tests, not a penetration test.

## What has to be protected

The main boundary is between the browser and the Worker: nothing that the browser sends is trusted. The second is a merge to `main`, which goes live.

| Threat | Protection |
|---|---|
| Answers seen during a timed test | Answers are removed on the server. Ids are checked against an index before a file is opened |
| Question packs opened directly | `/seed` and `/__catalog` are refused, also with encoded addresses |
| Another visitor's attempt read or changed | Random ids. The owner always comes from an HTTP-only cookie, and each session only reaches its own copy |
| A changed progress file | Every entry is checked before it is saved. Text from it is escaped like all question text |
| Forged scores | The server marks every answer and ignores marks sent by the browser |
| Requests from other sites | Routes that change something accept same-origin requests only. No CORS headers |
| Script injection | Question text is escaped, KaTeX runs without trusted commands, and a content security policy allows the site's own files only |
| SQL injection | Every value is passed as a parameter |
| Floods of requests | 1,200 API requests a minute for each address, size limits on request bodies |
| Private replies in a shared cache | `Cache-Control: private, no-store` on every API reply |
| Bad code on `main` | Protected branch: no force push, and both CI jobs must pass |
| Vulnerable packages | `npm audit` on every pull request, Dependabot updates every month |
| Leaked secrets | GitHub secret scanning and push protection. Settings come from environment variables |

## Results

- No key, token or password was found in the files, the packed question data or the history of the code.
- `npm audit` reports 0 known vulnerabilities.
- `npm test` passes all 26 tests, 17 of them against the built Worker.

The tests cover security headers, access to question files, answers in timed tests of every exam, cookie flags, access to other visitors' attempts, cross-site requests, malformed and oversized input, forged marks and attempts, restored progress files, caching, deletion of a session, and the request limit.

## Known limits

- Practice mode shows answers by design, and this repository is public. Timed tests are for self-practice, not for ranking or prizes.
- An attempt is kept in the browser, so its timer can be changed there.
- The content security policy allows inline scripts, because Next.js needs them on static pages.

Repeat this review when accounts, uploads or a production database are added.
