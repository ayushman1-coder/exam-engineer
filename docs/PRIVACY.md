# Privacy

Every PYQ works without an account and does not ask for personal details.

| Data | Purpose | Where | How long |
|---|---|---|---|
| Answers, scores, time on each question, bookmarks, custom tests, practice days, settings | Show the visitor's progress | The visitor's browser | Until the visitor deletes it |
| Random session id | Keep a JEE Main attempt with its owner | HTTP-only cookie | 400 days |
| Totals for each question: correct, wrong, blank, time | Show how others did on a question | Cloudflare D1 | No limit. They hold nothing about a single visitor |
| Attempts in progress | Marking | Memory of the Worker | Until the instance stops |
| IP address | Deliver pages and limit floods of requests | Cloudflare | As set by the hosting plan |

- Names, email addresses, phone numbers, schools, ages and locations are not collected on the site.
- Visitors can write to everypyq6@gmail.com. Their address and message are used only to answer them.
- The totals for each question are sums. No session id, address or date is stored with them, and they are shown only after 20 answers.
- There are no adverts, no analytics scripts and no tracking on other sites.
- Cloudflare hosts the site. GitHub holds the code and no visitor data.
- The page `/your-data` lets visitors download everything, restore the file on another device, or delete everything. A restored file is read in the browser. It is not uploaded.

If accounts, feedback forms or a production database are added, this page has to be updated first.
