# Cloudflare deployment

## Now

| Setting | Value |
|---|---|
| Worker | `exam-engineer`, on its `workers.dev` address |
| Trigger | Push to `main` (Workers Builds) |
| Build | `npx opennextjs-cloudflare build` |
| Deploy | `npx wrangler deploy` |
| Configuration | `wrangler.jsonc` |

Test before a merge: `npm run preview`, then `npm test` in a second terminal.

**Undo a bad release:** Workers & Pages → `exam-engineer` → Deployments → choose the last good version → Rollback. Then revert the commit on `main`, or the next push brings the fault back.

## Later: your own domain

Nothing here has been done.

1. Buy the domain and add it to Cloudflare.
2. Worker → Settings → Domains & Routes → Add → Custom domain.
3. Set `APP_URL` and `PUBLIC_APP_ORIGIN` to the new address, and add the old one to `APP_ALLOWED_ORIGINS`.
4. Test practice, a timed test and a custom test on the new address.
5. Tell students early. **Browser progress belongs to one address and does not move to the new one.** They can download a copy, but it cannot be loaded yet.
6. Add a rate limiting rule for `/api/*`. This is not possible on `workers.dev`.
7. Redirect the old address only after the new one works.
8. Leave HSTS without `includeSubDomains` and `preload` until every subdomain uses HTTPS.
