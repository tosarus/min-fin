# Plan: move to Render and replace Auth0

Status: in progress. A1 is done, 2026-12-24. The UI work has its own plan: [plan-ui-refresh.md](plan-ui-refresh.md).

## Goal

- Host the app somewhere with a long-term future. Heroku has only had [maintenance-focused support](https://render.com/docs/migrate-from-heroku) since February 2026.
- Sign in with Google directly, without Auth0, and close the two security gaps in the current login.
- Keep the app plain Node and Postgres, so another move would only need new settings and a database copy.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Host | Render | Closest to how Heroku works, so little has to change |
| Order | Hosting first, then sign-in | If the new login fails on Render, Heroku still works |
| Overlap | Heroku keeps running from the `old-host` branch, with its own database | A fallback without time pressure. The data may differ. |
| Login | Google only, handled by our server | There is one real user, and we don't want to store passwords |
| Session | Signed cookie, 30 days | No session table, so no schema change |
| User key | Email, as now | Existing data carries over without a schema change |
| Database schema | No changes | |

**Cost:** about $13 a month plus $0.30 per GB of database storage, compared with about $12 on Heroku's smallest always-on setup. While both run, you pay for both ([Render](https://render.com/pricing) and [Heroku](https://www.heroku.com/pricing/) prices, December 2026).

## Before starting

- [x] `fixes` is merged, deployed and tested on Heroku.
- [x] Heroku no longer deploys from `master`, and the `old-host` branch exists.
- [ ] Heroku deploys from `old-host`.

---

## Part A: hosting

### A1. Code changes (done)

| File | Change |
|---|---|
| `server/config.ts`, `server/app.ts` | Read the number of proxies from `TRUST_PROXY` (default 1, as on Heroku). A wrong number breaks rate limiting, and later the secure login cookie. |
| `server/config.ts` | `LOG_FORMAT` changes the request log, which is how `TRUST_PROXY` is measured in A4. |
| `server/routing/controllers/PublicController.ts` | Take the version from `RENDER_GIT_COMMIT`, falling back to the Heroku variables, then `dev`. |
| `package.json` | Change Node from `<23` to `22.x`, so the host can't choose an older or newer major version. |

No change is needed for database encryption. Production already uses TLS without checking the certificate, and Render's internal connections support [TLS with self-signed certificates](https://render.com/docs/postgresql-creating-connecting).

### A2. Create the database (you)

In Render, create a Postgres database:

- **Plan:** the smallest paid one. Free databases expire.
- **Version:** 18. The copy works from any Heroku version up to 18.
- **Region:** the closest to you. The web service has to use the same one.

Don't create the web service yet. The app creates its own tables on first start, and the copy needs an empty database.

### A3. Copy the data (you, in a codespace)

This only reads from Heroku, so the app there keeps running. `pg_dump` has to be at least as new as Heroku's Postgres, so install version 18:

```bash
sudo apt-get update && sudo apt-get install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt-get install -y postgresql-client-18
PATH=/usr/lib/postgresql/18/bin:$PATH
```

Paste both addresses when asked. This way they don't end up in the command history:

```bash
read -rsp "Heroku DATABASE_URL: " OLD; echo
read -rsp "Render external URL: " NEW; echo
```

New ids come from the `uuid-ossp` extension, which no migration creates. See which schema it's in on Heroku, probably `public` or `heroku_ext`:

```bash
psql "$OLD" -Atc "select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'uuid-ossp'"
```

Create it in the same schema on Render, then copy the tables:

```bash
SCHEMA=public   # the answer from above
psql "$NEW" -c "create schema if not exists $SCHEMA" -c "create extension if not exists \"uuid-ossp\" schema $SCHEMA"

pg_dump -Fc --no-acl --no-owner -t 'public.*' "$OLD" -f /tmp/min-fin.dump
pg_restore --single-transaction --no-acl --no-owner -d "$NEW" /tmp/min-fin.dump
```

`--single-transaction` means that either everything is copied or nothing.

**Compare right away**, before anything is saved on either side. No output from `diff` means that both are the same:

```bash
cat > /tmp/check.sql <<'SQL'
select 'users' as item, count(*)::text as value from users
union all select 'workbooks', count(*)::text from workbooks
union all select 'accounts', count(*)::text from accounts
union all select 'transactions', count(*)::text from transactions
union all select 'cash_flows', count(*)::text from cash_flows
union all select 'budget_accounts', count(*)::text from budget_accounts
union all select 'migrations', count(*)::text from pgmigrations
union all select 'transaction total', sum(amount_cent)::text from transactions
union all select 'balances', md5(string_agg(id::text || balance_cent, ',' order by id::text)) from accounts
union all select 'next order', last_value::text from transactions_order_seq;
SQL
psql "$NEW" -Atf /tmp/check.sql
diff <(psql "$OLD" -Atf /tmp/check.sql) <(psql "$NEW" -Atf /tmp/check.sql) && echo same
```

Then run `rm /tmp/min-fin.dump`, because it holds all your data. In Render, limit the database's external access to your own IP address. By default any address may try to connect.

### A4. Create the web service (you)

Create it from the GitHub repository, branch `master`, in the same region as the database:

| Setting | Value |
|---|---|
| Plan | Smallest paid. The free one sleeps when idle, so the first page takes a while. |
| Build command | `yarn install --frozen-lockfile && yarn build` |
| Start command | `node dist/server` |
| Health check path | `/` |
| Auto-deploy | After CI checks pass. Render then waits for the GitHub checks. |
| `DATABASE_URL` | **Internal** database URL |
| `ADMIN_INIT_LIST`, `AUTH0_DOMAIN`, `AUTH0_AUDIENCE` | Same as on Heroku |
| `TRUST_PROXY` | `3`, then measure it as described below |

- Don't set `NODE_ENV` yourself. Render sets it when the app runs. If it's also set during the build, the build tools aren't installed.
- Don't use an `/api` address for the health check. Render checks [every few seconds](https://render.com/docs/health-checks), and our API allows 100 requests per 15 minutes.
- In Auth0, **add** the new address to the allowed callback, logout and web origin URLs. Keep the Heroku one.

**Measure `TRUST_PROXY`.** [Others report 3](https://docs.webdecoy.com/installation/render/), but Render doesn't document it:

1. Set `LOG_FORMAT` to `ip=:remote-addr forwarded=":req[x-forwarded-for]" :url`.
2. Run `curl -H "X-Forwarded-For: 1.2.3.4" https://<render-address>/api/public/version` and look at the log.
3. The number is right when `ip` shows your own public address. If it shows a proxy, raise the number; if it shows `1.2.3.4`, lower it.
4. Remove `LOG_FORMAT`.

### A5. Check the app

- [ ] Log in and see the same net worth and account balances as on Heroku.
- [ ] Add, edit and delete a transaction. Adding one also proves that new ids work.
- [ ] The footer shows the deployed commit.
- [ ] Restart the service and check that it starts cleanly.

### A6. While both run

| | Render | Heroku |
|---|---|---|
| Branch | `master` | `old-host` |
| Gets | All new work | Nothing, except an urgent fix |
| Data | Its own copy | Its own copy |

- **Nothing keeps the two databases in sync, and they can't be merged later.** Pick one for real data, ideally Render once A5 is done, and use the other only to try things or as a fallback.
- **To start over with fresh Heroku data**, suspend the Render service and repeat A3 with `pg_restore --clean --if-exists --single-transaction ...`. This **replaces everything saved on Render**.
- **Auth0 has to stay** as long as Heroku runs, because `old-host` signs in with it.
- Check `yarn audit` on `old-host` too, if it runs for long.

### A7. Turn Heroku off, when you're ready

1. Decide which data is the real one. If it's Heroku's, copy it once more as described in A6.
2. Download a last backup and store it safely.
3. Delete the Heroku app and database. This also retires the old database password. The old address stops working, so update bookmarks and phone shortcuts first.
4. In the code, remove `Procfile` and the Heroku version variables, and replace the Heroku notes in the README.
5. Delete the `old-host` branch.

**Backups:** paid Render databases can be restored to [any point in the last 3 days](https://render.com/docs/postgresql-backups). Also keep an occasional export of your own, from Settings or `pg_dump`.

---

## Part B: Google sign-in

### What this fixes

- **Tokens in `localStorage`:** any script running on the page could read them. The new cookie can't be read by scripts.
- **Unverified emails:** the server trusts the email it gets from Auth0 without checking that it was verified. Google's `email_verified` will be required.

### B1. Set up Google (you)

1. In Google Cloud, create a project and an OAuth client of type "Web application".
2. Request only `openid`, `email` and `profile`. With just these, Google's [test-user limits don't apply](https://support.google.com/cloud/answer/15549945).
3. Add these redirect addresses. They must match exactly:
   - `https://<render-address>/api/auth/callback`
   - `http://localhost:3000/api/auth/callback`
4. Check that your email in the `users` table is exactly the Google account you'll use, including upper and lower case. Your data is tied to it.

New settings on Render:

| Setting | Value |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google Cloud |
| `SESSION_SECRET` | Long random text. Changing it signs everyone out. |
| `APP_URL` | The service's own address, such as `https://min-fin.onrender.com` |

### B2. How it will work

1. "Login" opens `GET /api/auth/login`. The server creates one-time `state`, `nonce` and PKCE values, keeps them in a 10-minute cookie and redirects to Google.
2. Google returns to `GET /api/auth/callback`. The server checks `state`, exchanges the code, and verifies the ID token, its `nonce` and `email_verified`.
3. The server sets the session cookie (email, name, picture) and redirects to the app.
4. Requests send the cookie automatically. "Logout" calls `POST /api/auth/logout`, which clears it.

The cookie is `HttpOnly`, `Secure` in production and `SameSite=Lax`. Requests that change data must also come from `APP_URL`, which blocks requests forged by other sites.

### B3. Server changes

| File | Change |
|---|---|
| `server/auth/` | Replace the Auth0 token check with the Google login code and session settings. |
| New `AuthController` | The login, callback and logout routes. |
| `middleware/CheckToken.ts` | Becomes `CheckSession`: reads the email from the cookie, otherwise returns 401. |
| `AuthenticateController.ts` | On first sign-in, use the name and picture from the session. Use the email if Google sends no name, because the database requires one. |
| `server/config.ts` | New settings. Remove the Auth0 and picture addresses from the content security policy, as the UI doesn't show pictures. |

New users can still sign in, see the "waiting for approval" page and view their own info.

### B4. Client changes

| File | Change |
|---|---|
| `src/auth/` | Remove `Auth.ts`, `config.ts` and `utils.ts`. `AuthProvider` just loads `/api/userinfo` and treats 401 as signed out. |
| `src/store/clients/` | Remove the token header and the split between private and public clients. |
| `src/store/sagaCallers.ts` and slices | Stop passing `auth` to every call. |
| `src/common/LoginLogout.tsx` | Use the new routes. |
| `src/index.tsx` | Delete leftover Auth0 entries from `localStorage` once at startup. |

If the session expires while you work, show "Please sign in again" instead of a general error.

### B5. Packages

- **Remove:** `@auth0/auth0-spa-js`, `express-jwt` and `jwks-rsa`.
- **Add:** `google-auth-library` (Google's own, needs Node 22 or newer), `cookie-session` and its types.

### B6. Tests

Automated, with Google's replies faked:

- [ ] Callback is refused if `state` or `nonce` is wrong or missing, the token is for another app, or the email isn't verified.
- [ ] No cookie, a changed cookie or an expired one gives 401.
- [ ] A user who isn't approved gets 403 on every data route, but can load their own info.
- [ ] A data-changing request from another site is refused.
- [ ] Logout clears the session.
- [ ] Existing ownership tests still pass.

By hand on Render: sign in with your account and with a second Google account that isn't approved, reload, sign out, and import a CSV.

### B7. Finish

1. Deploy to Render, then sign in and compare your balances. To go back, redeploy the previous version in Render.
2. Delete the Auth0 settings on Render.
3. Delete the Auth0 application itself only after Heroku is turned off, because `old-host` still uses it.
4. Run `yarn audit` in the codespace, and update the README.

---

## Risks

| Risk | What we do |
|---|---|
| Data is lost or changed during the copy | The copy only reads from Heroku, and totals are compared right after it |
| New data is spread over both hosts | Pick one for real data. The databases can't be merged. |
| Locked out after the login change | Check the exact email beforehand; the previous version can be redeployed |
| Google account loses access | It's the only way in. Recover the account through Google, or change the email in the database |
| Email used as the user key | Google recommends its permanent `sub` id instead. Email is fine for one user; revisit if others join |

## Still to confirm

- [ ] Keep the free Render address, or buy a domain? With your own domain, the address would stay the same if you ever move again. It can also be added later, but then `APP_URL` and the Google redirect address have to change too.
- [ ] Which Render region is closest to you?
