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

`yarn dev` opens the app at `http://localhost:3000` with made-up data, without a database, `.env` or Google. Changes are lost when it stops. Import and export don't work there.

To see what a new user sees, open `/api/auth/login?user=new`.

### Deployment

Render runs `master`. [Heroku][3] still runs the `old-host` branch with its own copy of the data, until it's retired. See [the plan](docs/plan-hosting-and-auth.md).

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
- `APP_URL`: the address of the app. Leave it unset locally, where it defaults to `http://localhost:3000`, and on Render, unless the app has its own domain there.

New users can sign in, but see no data until an admin allows them in Settings.

### Version

The footer shows the version from `package.json` and the commit, which links to GitHub, and on PPE also the branch. Raise the version in `package.json` before merging a larger change to `master`.

### PPE

A second Render service, `min-fin-ppe`, to try a branch before it goes to `master`. It's deployed on demand and uses its own database, `min_fin_ppe`, in the same Postgres as production. The setting `APP_ENV=PPE` marks the page with an orange strip and logo, and the browser tab with an orange icon. Never set it in production.

To fill or refresh it with a copy of production, run this in a codespace:

> bash scripts/copy-to-ppe.sh

- Before: in Render, allow external access under min-fin-db > Info > Networking. Remove it again afterwards.
- It asks for the external address of the production database and stores it nowhere. Production is only read, and **everything in the PPE database is replaced**.
- After: deploy or restart PPE, so that it applies the database updates of its branch.

### Known limitations

- **Removed bank accounts and cards.** Their transactions can't be deleted, and changing the amount of one doesn't update the category history. When fixing the delete, leave editing alone: the leftover `cash_flows` rows still feed the category history.
- **Import.** Refunds are imported as spending, exported opening balances change sign, and an account without any transfer makes the import fail.
- **Request limit.** The API allows 100 requests per 15 minutes from one address, see `rateLimit` in `server/config.ts`.

### Credits

- [CashCash Desktop](https://github.com/Winbee/cashcash-desktop) by Samuel Gagnepain <cashcash.help@gmail.com>
- [routing-controllers](https://github.com/typestack/routing-controllers) by TypeStack

[1]: https://vitejs.dev/
[3]: https://www.heroku.com/
[4]: https://console.cloud.google.com/auth/clients
