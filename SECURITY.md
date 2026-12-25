# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use **Security → Report a vulnerability** on this repository to send a private report, with:

- the page, API route or file affected
- the steps to reproduce it
- what an attacker could do with it

Only the current `main` branch is supported.

## How the project is protected

- Secrets are read from environment variables and never stored in the repository.
- Requests that change data must come from the site itself.
- Guest sessions use HTTP-only cookies, and saved data is always looked up by the owner's session.
- API input is validated, and database queries use parameters.
- Answers are removed from test papers before they are sent to the browser.
- Dependencies are checked on every pull request.
