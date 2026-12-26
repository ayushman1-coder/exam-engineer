# Launch checklist

## Accounts and repository

- [ ] Two-factor sign-in on GitHub, Cloudflare and the email behind them
- [ ] GitHub → Settings → Rules: protect `main` (pull request and passing CI required, no force push)
- [ ] GitHub → Settings → Advanced Security: turn on private vulnerability reporting and Dependabot security updates
- [ ] GitHub → repository "About": description and website address
- [ ] Delete old `fig-*` and `fix/*` branches after checking that nothing in them is needed

## Site

- [ ] CI passes on `main`, and the live site opens after the deploy
- [ ] One practice set and one timed test of each exam on a phone
- [ ] `PYQ_TESTING_MODE` is not set in Cloudflare
- [ ] Cloudflare usage notification is on. The free plan has a daily request limit

## Content

- [ ] Question papers: check what the exam authorities allow
- [ ] Worked solutions: many JEE Main solutions in the data link to or name other websites, and no permission is recorded in this repository. Get permission, or replace them with your own
- [ ] A contact address for copyright and privacy questions

## Only before accounts

- [ ] Everything under "Decision: no accounts yet" in [PRIVACY_DATA_MAP.md](PRIVACY_DATA_MAP.md)
- [ ] Policies reviewed by a lawyer and published
- [ ] Restore from backup tested
