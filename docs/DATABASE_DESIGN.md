# Database design

## Today

Production has **no database**. Questions are files, and progress is in the browser:

| Browser key | Content |
|---|---|
| `exam-engineer-attempt:*` | JEE Main attempts, at most 60 |
| `exam-engineer-bookmarks`, `-subjects`, `-days`, `-daily`, `-fullscreen` | Bookmarks, subject of each question, practice days, daily question, a setting |
| `advanced:v1:practice/test/summary:*` | JEE Advanced, NEET and custom test progress |
| `custom:v1:sets` | Custom tests |
| `pyq_theme` | Light or dark |

No passwords, tokens or personal details are kept there. It is not a backup: clearing the browser deletes it.

The code also supports PostgreSQL (`migrations/`). Every personal table points to `guest_users` with `on delete cascade`, so deleting a session deletes its records.

## Proposal for accounts (not built)

**Cloudflare D1** fits best: it sits beside the Worker, needs no public address or password, and Time Travel can restore an earlier state. PostgreSQL is worth the extra service only if the question bank itself has to move into a database. Questions should stay in files, so that D1 holds student data only.

| Table | Main columns | Rules |
|---|---|---|
| `users` | id, provider, provider_subject, display_name, created_at, status | Unique (provider, provider_subject). Email only if it is really needed |
| `sessions` | token_hash, user_id, created_at, expires_at, revoked_at | Only the hash of the token is stored |
| `attempts` | id, user_id, exam, paper_id, mode, started_at, submitted_at, marks, total, counts | Index (user_id, started_at). Times and marks set by the server |
| `attempt_responses` | attempt_id, question_id, response, outcome | Primary key (attempt_id, question_id) |
| `bookmarks` | user_id, question_id, created_at | Primary key (user_id, question_id) |
| `reports` | id, user_id (optional), question_id, category, details, status, created_at | Index (status, created_at) |
| `admin_log` | id, admin_id, action, target, created_at | Only added to, never changed |

- The user id always comes from the session, never from the request.
- Every query on personal data includes `user_id`.
- Student tables delete with the user.
- When a student signs in, device progress is **added**. A newer server record is never replaced.
- Migrations only add. Changing or dropping data needs a tested backup and a separate approval.

## Backup

| Data | Copy | Restore |
|---|---|---|
| Questions, answers, solutions, figures | Git history on GitHub and in every clone | Check out an earlier commit |
| Student progress | The visitor's own download from "Your data" | No import yet |
| Future D1 data | Time Travel, plus a weekly private export | Must be tested before launch |
