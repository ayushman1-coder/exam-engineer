# Threat model

## Who and what

| Part | Today | Trusted? |
|---|---|---|
| Visitor or guest student | Anyone on the internet | No |
| Registered student | Does not exist yet | – |
| Administrator | No admin pages. Changes go through GitHub | The repository owner |
| Browser storage | The visitor's own progress | No: the server validates what comes back |
| Worker | Marks answers and removes answers from tests | Yes |
| Question bank and answer keys | Files in this public repository | Yes, changed only by commits |
| Database, email | Not connected | – |
| Cloudflare, GitHub | Hosting, code and deployment | Yes, through the owner's accounts |

The main trust boundary is between the browser and the Worker. The second is a merge to `main`, which goes live.

## Threats

| Threat | Protection | Left over |
|---|---|---|
| Takeover of the GitHub or Cloudflare account | Two-factor sign-in (the owner must check) | Highest impact of all |
| Bad code reaches `main` | CI, Dependabot, secret scanning | Branch protection is off |
| Answers seen during a timed test | Answers are removed on the server, ids are checked against the index | Practice mode and this repository show them |
| Reading or changing another student's attempt | Random ids, owner taken from an HTTP-only cookie | Someone who uses the same browser |
| Forged score | Marked on the server | Timer can be changed in the browser |
| Flood of requests | Limit per address, size limits, narrow input | Large attacks from many addresses can use up the Cloudflare quota |
| Script injection | Escaping, content security policy | Inline scripts are allowed |
| Copying the question bank | None possible: the content is public | Accepted |

## Before accounts are added

New threats would be stolen sessions, access to other students' records, a leaked database, and unlawful collection of children's data. [DATABASE_DESIGN.md](DATABASE_DESIGN.md) and [PRIVACY_DATA_MAP.md](PRIVACY_DATA_MAP.md) say what has to be ready first.
