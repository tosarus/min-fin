# min-fin

Web-app for Mini Finance

## Project Info

### Tooling

React SPA built with [Vite][1], Express API server in `server/`, shared types and calc engine in `shared/`.

> yarn dev — client on :3000 with made-up data from a preview server on :3010
> yarn dev:db — the same with the real server and a database, see Database
> yarn build — client + server into `dist/`
> yarn test — vitest
> yarn lint — ESLint and formatting
> yarn lock:public — point `yarn.lock` URLs back to the public registry; run after installing through a private npm mirror

GitHub runs lint, tests and the build on every push, see `.github/workflows/checks.yml` and the Actions tab.

### Local development

`yarn dev` opens the app at `http://localhost:3000` with made-up data, without a database, `.env`, Google or Plaid. Changes are lost when it stops. Import doesn't work there.

To see what others see, open `/api/auth/login?user=new` for a user without access, `?user=stranger` for somebody who isn't invited, or `?user=other` for somebody with whom a workbook is shared.

### Deployment

Render runs `master` at `https://min-fin.aristos.dev`, and deploys it when the GitHub checks pass. [Heroku][3] still runs the `old-host` branch with its own copy of the data, until it's [turned off](docs/plan-heroku-deprecation.md).

Settings of the web service in Render, besides those under Authentication:

- Build command `yarn install --frozen-lockfile && yarn build`, start command `node dist/server`.
- Health check path `/`. Don't use an `/api` address, because Render's frequent checks would reach the request limit.
- `DATABASE_URL`: the internal address of the database.
- `TRUST_PROXY`: `2`, the number of proxies in front of the app. The request limit needs it to tell visitors apart.
- Leave out `NODE_ENV`. Render sets it when the app runs. If it's also set during the build, the build tools aren't installed.

The domain is a `CNAME` in Cloudflare to `min-fin.onrender.com`, set to **DNS only**. The app has its own domain because Chrome showed a "Dangerous site" warning for the `onrender.com` address.

If the domain or the Cloudflare setting changes, check `TRUST_PROXY` again:

1. Set `LOG_FORMAT` to `ip=:remote-addr forwarded=":req[x-forwarded-for]" :url`.
2. Run `curl -H "X-Forwarded-For: 1.2.3.4" https://min-fin.aristos.dev/api/public/info` and look at the log.
3. `ip` should be your own public address. If it's a proxy, raise the number. If it's `1.2.3.4`, lower it.
4. Remove `LOG_FORMAT`.

### Database

Postgres on Render, `min-fin-db`. It isn't reachable from outside Render, and local work doesn't need it. If you ever have to run `yarn dev:db` with real data, use the PPE database, never the one of production:

- In Render, allow only your own IP address under min-fin-db > Info > Networking. Remove it again afterwards.
- Take the external address from min-fin-db > Connect, change the database name at the end to `min_fin_ppe`, and put it into .env as `DATABASE_URL`.
- Add `PGSSLMODE=no-verify` to .env, and the settings under Authentication.

Pending migrations run on every server start. Add `RUN_MIGRATIONS=skip` to .env to disable that.

### Authentication

Sign-in with [Google][4]. The session is a signed cookie that lasts 30 days. Settings, in .env for `yarn dev:db`:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the OAuth client in Google Cloud. Its redirect addresses must include `http://localhost:3000/api/auth/callback`.
- `SESSION_SECRET`: random text of at least 32 characters, e.g. from `openssl rand -base64 32`. Changing it signs everyone out.
- `ADMIN_INIT_LIST`: emails of the admins who always have access, separated by `;`. Without it, nobody can sign in to an empty database. Add other admins in Settings.
- `APP_URL`: the address of the app. Leave it unset locally, where it defaults to `http://localhost:3000`, and on Render, unless the app has its own domain there.

Only invited people can sign in. An admin adds their Google address in Settings, and tells them, because the app sends no email. Admins can also make others admins, switch off somebody's access, and remove users with all their workbooks. The admins in `ADMIN_INIT_LIST` can't be changed in the app, so that nobody gets locked out.

The owner of a workbook can share it in Settings. The others can change everything in it, but only the owner can rename, remove or share it. Sharing it with somebody new adds them to the user list, where an admin has to approve them first.

### Bank sync

Being built, see the [plan](docs/plan-bank-sync.md). It reads accounts from banks through [Plaid][5]. The page "Connections" only shows up when all of these are set:

- `PLAID_CLIENT_ID`: from the keys in Plaid's dashboard.
- `PLAID_SECRET_SANDBOX`: the secret for test banks with made-up data.
- `BANK_SECRET`: random text of at least 32 characters, like `SESSION_SECRET`. It encrypts the access to the banks in the database. If it's lost or changed, all banks have to be connected again, and Plaid's support has to remove the old connections.

To switch bank sync off, disconnect the banks before you remove the settings. Without the settings, a connected bank can't be disconnected, and its workbook can't be removed.

In Plaid's dashboard, add the address of the sign-in page under "Allowed redirect URIs" on the [API page][6]: the address of the app with `/connections/sign-in` at the end, such as `https://min-fin.aristos.dev/connections/sign-in`. Without it, Plaid's window doesn't open.

Real banks need `PLAID_ENV=production`, and `PLAID_SECRET_PRODUCTION` instead of the Sandbox secret. Set these only in production: Plaid's Trial plan allows 10 connections in total, and disconnecting a bank doesn't give one back.

### Version

The footer shows the version from `package.json` and the commit, which links to GitHub, and on PPE also the branch. Raise the version in `package.json` before merging a larger change to `master`.

### PPE

A second Render service, `min-fin-ppe`, to try a branch before it goes to `master`. It's deployed on demand and uses its own database, `min_fin_ppe`, in the same Postgres as production. The setting `APP_ENV=PPE` marks the page with an orange strip and logo, and the browser tab with an orange icon. Never set it in production. The other settings are the same as in production, except for its own `SESSION_SECRET`, the database name in `DATABASE_URL`, no `APP_URL`, and only test banks: its own `BANK_SECRET`, `PLAID_SECRET_SANDBOX`, and neither `PLAID_ENV` nor `PLAID_SECRET_PRODUCTION`.

To fill or refresh it with a copy of production, run this in a codespace:

> bash scripts/copy-to-ppe.sh

- Before: in Render, allow external access under min-fin-db > Info > Networking. Remove it again afterwards.
- It asks for the external address of the production database and stores it nowhere. Production is only read, and **everything in the PPE database is replaced**. Bank transactions are copied too, but not the access to the banks, so PPE can't sync them.
- After: deploy or restart PPE, so that it applies the database updates of its branch.

### Known limitations

- **Export and import.** The file holds the accounts and transactions of the active workbook, but no budgets, so it doesn't replace a database backup. Import needs an empty workbook and a file of at most 5 MB. Files from versions before 0.3.0 can't be imported.
- **Shared workbooks.** Changes that others make show up after a reload, or when you return to the app after more than a minute. If two people change the same thing, the last one wins.
- **Request limit.** The API allows 100 requests per 15 minutes from one address, see `rateLimit` in `server/config.ts`.

### Credits

- [CashCash Desktop](https://github.com/Winbee/cashcash-desktop) by Samuel Gagnepain <cashcash.help@gmail.com>
- [routing-controllers](https://github.com/typestack/routing-controllers) by TypeStack

[1]: https://vitejs.dev/
[3]: https://www.heroku.com/
[4]: https://console.cloud.google.com/auth/clients
[5]: https://dashboard.plaid.com/developers/keys
[6]: https://dashboard.plaid.com/developers/api
