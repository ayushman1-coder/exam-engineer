# Privacy and data map

## What is handled today

| Data | Purpose | Where | How long |
|---|---|---|---|
| Answers, scores, bookmarks, custom tests, practice days, theme | Show the visitor's progress | Their browser | Until they delete it |
| Random session id | Keep a JEE Main attempt with its owner | HTTP-only cookie | 400 days |
| Attempts in progress | Marking | Server memory, newest 500 for each instance | Until the instance stops |
| IP address | Deliver pages, limit floods | Cloudflare | Short. Check the log retention of the current Cloudflare plan |

Not collected: name, email, phone, school, date of birth, location, government ID. There are no adverts, no analytics scripts and no tracking on other sites.

**Processors:** Cloudflare (hosting). GitHub holds the code, not visitor data.

Visitors can download and delete everything on `/your-data`.

## Students under 18

Many JEE and NEET students are under 18. In India that makes them children under the Digital Personal Data Protection Act, 2023.

- The Act and the DPDP Rules, 2025 (Gazette G.S.R. 843(E) and 846(E), 13 November 2025) start in stages.
- The main duties, among them notice, consent, security, erasure and **verifiable consent of a parent** for a child's data (Act section 9, Rule 10), are published to start on **13 May 2027**.
- The Rules exempt some educational institutions for some purposes. Do not assume that this covers a private practice website.

These dates come from published summaries of the Gazette. A lawyer must check the Gazette text, later amendments and other laws that already apply. **This page is not legal advice.**

## Decision: no accounts yet

Accounts are postponed because there is no process yet to know who is a child and to get and prove a parent's consent. Everything works without an account.

Before accounts open, these are needed:

- [ ] Legal advice on children, consent and the education exemption
- [ ] An age question and a parent consent process, or accounts for adults only
- [ ] A contact person and email for data questions
- [ ] Reviewed policies ([drafts](policies/))
- [ ] Account deletion, export and consent withdrawal, all tested
- [ ] A plan for data breaches
