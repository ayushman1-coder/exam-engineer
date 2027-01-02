# Deployment

The site runs as one Cloudflare Worker, configured in `wrangler.jsonc`. Cloudflare Workers Builds deploys every push to `main`.

| Setting | Value |
|---|---|
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler deploy` |

## Settings

Every setting is optional. For local development, copy `.env.example` to `.env.local`, which Git ignores. In production, set them under Workers & Pages → `exam-engineer` → Settings → Variables and Secrets.

| Name | Secret | Purpose |
|---|---|---|
| `APP_URL` or `PUBLIC_APP_ORIGIN` | No | Public address of the site, used to refuse requests from other sites |
| `APP_ALLOWED_ORIGINS` | No | Extra allowed addresses, separated by commas |
| `DATABASE_URL` | **Yes** | PostgreSQL connection |
| `DATABASE_URL_UNPOOLED` | **Yes** | Direct connection for migrations and the import |
| `PYQ_TESTING_MODE` | No | Switches visitor limits off. Never set it in production |

`API_LIMITER`, `ASSETS`, `IMAGES` and `WORKER_SELF_REFERENCE` are bindings from `wrangler.jsonc`, not secrets.

If a secret is ever committed, replace it at the provider first. Deleting the file is not enough, because the Git history keeps it.

## Question statistics

"Average time of others" and "Others who got it right" come from the Cloudflare D1 database `question-stats`, bound as `STATS` in `wrangler.jsonc`. Without it the site works, counts nothing and shows only the visitor's own times.

To set it up in another account:

1. `npx wrangler d1 create question-stats`
2. Put the printed id in `wrangler.jsonc` as the `database_id`.
3. `npx wrangler d1 migrations apply question-stats --remote`

Each finished test writes one row for each question that was opened. The browser reports the times, so the averages are a guide and not a measurement.

## Release

1. Create the local table once with `npx wrangler d1 migrations apply question-stats --local`, then test the change with `npm run preview`, then `npm test` in a second terminal.
2. Open a pull request. `main` accepts it only when the `checks` and `security-tests` jobs pass.
3. Merge. Cloudflare builds and deploys the new version.

## Rollback

Open Workers & Pages → `exam-engineer` → Deployments, choose the last good version and roll back. Then revert the commit on `main`, or the next push brings the fault back.

## Custom domain

1. Add the domain to Cloudflare, then to the Worker under Settings → Domains & Routes.
2. Set `APP_URL` to the new address, and add the old one to `APP_ALLOWED_ORIGINS`.
3. Test practice, a timed test and a custom test on the new address before you redirect the old one.

Progress in the browser belongs to one address and does not move to a new one. Tell visitors early.
