# Environment setup

Never write a real value in this repository, an issue or a chat.

## In use

| Name | Secret? | Needed? | Purpose |
|---|---|---|---|
| `APP_URL`, `PUBLIC_APP_ORIGIN` | No | Recommended | Public address, for cross-site checks |
| `APP_ALLOWED_ORIGINS` | No | Optional | Extra allowed addresses, separated by commas |
| `DATABASE_URL` | **Yes** | Optional | PostgreSQL. Not set in production today |
| `DATABASE_URL_UNPOOLED` | **Yes** | Optional | Direct connection for migrations |
| `PYQ_TESTING_MODE` | No | Never in production | Switches visitor limits off |

`API_LIMITER`, `ASSETS`, `IMAGES` and `WORKER_SELF_REFERENCE` are bindings in `wrangler.jsonc`, not secrets.

## Only if accounts or feedback are built

| Name | Secret? |
|---|---|
| `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY` | No |
| `GOOGLE_CLIENT_SECRET`, `TURNSTILE_SECRET_KEY`, `EMAIL_API_KEY` | **Yes** |

## Add a secret to Cloudflare

Cloudflare dashboard → Workers & Pages → `exam-engineer` → Settings → Variables and Secrets → Add → type **Secret**. Or run `npx wrangler secret put NAME`, which asks for the value without showing it.

If a secret is ever committed: replace it at the provider first, then clean up. Deleting the file is not enough, because the history keeps it.

## Local development

Copy `.env.example` to `.env.local`, which Git ignores. No value is needed to start. Then follow "Getting started" in the [README](../README.md).
