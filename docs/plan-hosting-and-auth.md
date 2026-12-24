# Plan: move to Render and replace Auth0

Status: proposed, 2026-12-23. The UI work has its own plan: [plan-ui-refresh.md](plan-ui-refresh.md).

## Goal

- Host the app somewhere with a long-term future. Heroku has only had [maintenance-focused support](https://render.com/docs/migrate-from-heroku) since February 2026.
- Sign in with Google directly, without Auth0, and close the two security gaps in the current login.
- Keep the app plain Node and Postgres, so another move would only need new settings and a database copy.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Host | Render | Closest to how Heroku works, so little has to change |
| Order | Hosting first, then sign-in | The new host gives us a test app and test database to try the login on |
| Login | Google only, handled by our server | There is one real user, and we don't want to store passwords |
| Session | Signed cookie, 30 days | No session table, so no schema change |
| User key | Email, as now | Existing data carries over without a schema change |
| Database schema | No changes | |

**Cost:** about $13 a month plus $0.30 per GB of database storage, compared with about $12 on Heroku's smallest always-on setup ([Render](https://render.com/pricing) and [Heroku](https://www.heroku.com/pricing/) prices, December 2026).

## Before starting

- [ ] `fixes` is merged, deployed and has run on Heroku for a few days without problems.
- [ ] A new branch from `master` for part A, and another for part B.

---

## Part A: hosting

### A1. Code changes

| File | Change |
|---|---|
| `server/config.ts`, `server/app.ts` | Read the number of proxies from `TRUST_PROXY` (default 1, as on Heroku). A wrong number breaks rate limiting, and later the secure login cookie. |
| `server/routing/controllers/PublicController.ts` | Take the version from `RENDER_GIT_COMMIT`, falling back to the Heroku variables, then `dev`. |
| `server/database/db.ts` | Log errors from idle database connections. Today a dropped connection can stop the server. |
| `package.json` | Change Node from `<23` to `22.x`, so the host can't choose an older or newer major version. |
| `README.md` | Replace the Heroku deployment and database notes. |

No change is needed for database encryption. Production already uses TLS without checking the certificate, and Render's internal connections support [TLS with self-signed certificates](https://render.com/docs/postgresql-creating-connecting).

### A2. Set up Render

1. Create a paid Postgres database. Use the same major version as Heroku (`heroku pg:info` shows it) or newer.
2. In it, create a second database, `minfin_test`, with its own user, so the test app can't touch real data. If Render doesn't allow this, use a free database for tests.
3. Create two web services from the GitHub repository, in the **same region** as the database. Create each one only **after** its data has been restored (A3 for test, A4 for production), because the app creates its own tables on first start and the restore needs an empty database.

| | Test | Production |
|---|---|---|
| Plan | Free (sleeps when idle) | Smallest paid ($7) |
| Branch | The branch being tested | `master` |
| Database | `minfin_test` | Main database |

Settings for both:

| Setting | Value |
|---|---|
| Build command | `yarn install --frozen-lockfile && yarn build` |
| Start command | `node dist/server` |
| Health check path | `/` |
| `DATABASE_URL` | Internal database URL |
| `ADMIN_INIT_LIST` | Same as on Heroku |
| `AUTH0_DOMAIN`, `AUTH0_AUDIENCE` | Same as on Heroku, until part B |
| `TRUST_PROXY` | Measured in A3 |

Don't use an `/api` address for the health check. Render checks [every few seconds](https://render.com/docs/health-checks), and our API allows 100 requests per 15 minutes, so the checks would soon fail and Render would restart the app.

In Auth0, add both new addresses to the allowed callback, logout and web origin URLs.

### A3. Rehearse on the test app

- [ ] Copy the Heroku data into `minfin_test` using the A4 commands, but leave Heroku running (skip maintenance mode). Then create the test web service.
- [ ] Measure `TRUST_PROXY`: temporarily log `req.ip` and the number of `X-Forwarded-For` entries. The right value makes `req.ip` your own public address, even when a request sends a made-up header. [Others report 3](https://docs.webdecoy.com/installation/render/), but Render doesn't document it. Remove the logging afterwards.
- [ ] Run the checks in A5 and note how long the copy takes.

**Watch for:** the `uuid-ossp` extension. New ids come from its `uuid_generate_v1mc()`, and no migration creates it. Heroku may have installed it in a separate `heroku_ext` schema. List what the dump expects:

```bash
pg_restore -l /tmp/latest.dump | grep -iE 'extension|schema'
```

If `heroku_ext` appears, run this in the new database before restoring:

```sql
create schema if not exists heroku_ext;
create extension if not exists "uuid-ossp" schema heroku_ext;
```

### A4. Move the data

Run this in a codespace, because `pg_restore` isn't installed on the work PC. The codespace needs the Heroku CLI and Postgres client tools at least as new as Heroku's Postgres version.

```bash
# 1. stop changes on Heroku and take a backup
heroku maintenance:on --app <heroku-app>
heroku pg:backups:capture --app <heroku-app>
heroku pg:backups:download --app <heroku-app> --output /tmp/latest.dump

# 2. restore into Render, using the external database URL
pg_restore --verbose --no-acl --no-owner -d "<render-external-url>" /tmp/latest.dump

# 3. after the checks pass, delete the copy
rm /tmp/latest.dump
```

Then create the production web service, and limit the database's external access to your own IP address. By default Render allows connections from anywhere.

### A5. Check the result

Run this on both databases. Every line must match.

```sql
select 'users' as item, count(*)::text as value from users
union all select 'workbooks', count(*)::text from workbooks
union all select 'accounts', count(*)::text from accounts
union all select 'transactions', count(*)::text from transactions
union all select 'cash_flows', count(*)::text from cash_flows
union all select 'budget_accounts', count(*)::text from budget_accounts
union all select 'migrations', count(*)::text from pgmigrations
union all select 'transaction total', sum(amount_cent)::text from transactions
union all select 'balances', md5(string_agg(id::text || balance_cent, ',' order by id::text)) from accounts;
```

Then in the browser:

- [ ] Log in and see the same net worth and account balances as before.
- [ ] Add, edit and delete a transaction. Adding one also proves that new ids work.
- [ ] The footer shows the deployed version.
- [ ] Restart the service and check that it starts cleanly.

### A6. Finish

1. Switch to the new address. The app currently uses its Heroku address, which can't move to Render, so update bookmarks and phone shortcuts. The old address stops working when the Heroku app is deleted.
2. Leave Heroku in maintenance mode for two weeks, so nothing can be saved there by mistake.
3. Download a last backup, store it safely, then delete the Heroku app and database. This also retires the old database password.
4. Remove `Procfile` and the Heroku version variables.

**Going back:** until you save something on Render, turn Heroku's maintenance mode off and carry on there. After that, copy the data back first, or the new changes are lost.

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
   - `https://<production-address>/api/auth/callback`
   - `https://<test-address>/api/auth/callback`
   - `http://localhost:3000/api/auth/callback`
4. Check that your email in the `users` table is exactly the Google account you'll use, including upper and lower case. Your data is tied to it.

New settings for each web service:

| Setting | Value |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google Cloud |
| `SESSION_SECRET` | Long random text, different for each service. Changing it signs everyone out. |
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

- **Remove:** `@auth0/auth0-spa-js`, `express-jwt`, `jwks-rsa` and `axios`, which is only used to call Auth0.
- **Add:** `google-auth-library` (Google's own, needs Node 22 or newer), `cookie-session` and its types.

### B6. Tests

Automated, with Google's replies faked:

- [ ] Callback is refused if `state` or `nonce` is wrong or missing, the token is for another app, or the email isn't verified.
- [ ] No cookie, a changed cookie or an expired one gives 401.
- [ ] A user who isn't approved gets 403 on every data route, but can load their own info.
- [ ] A data-changing request from another site is refused.
- [ ] Logout clears the session.
- [ ] Existing ownership tests still pass.

By hand on the test app: sign in with your account and with a second Google account that isn't approved, reload, sign out, and import a CSV.

### B7. Finish

1. Deploy to production, then sign in and compare your balances.
2. Keep the Auth0 setup for two weeks. To go back, redeploy the previous version in Render.
3. Delete the Auth0 application and its settings on the server.
4. Run `yarn audit` in the codespace, and update the README.

---

## Risks

| Risk | What we do |
|---|---|
| Data is lost or changed during the move | Rehearse first, compare totals, keep Heroku and a final backup |
| Saving in both places | Heroku stays in maintenance mode |
| Locked out after the login change | Check the exact email beforehand; the previous version can be redeployed |
| Google account loses access | It's the only way in. Recover the account through Google, or change the email in the database |
| Email used as the user key | Google recommends its permanent `sub` id instead. Email is fine for one user; revisit if others join |

## Still to confirm

- [ ] Heroku's Postgres version and database size (`heroku pg:info`).
- [ ] Keep the free Render address, or buy a domain? With your own domain, the address would stay the same if you ever move again. It can also be added later, but then `APP_URL` and the Google redirect address have to change too.
- [ ] Which Render region is closest to you?
