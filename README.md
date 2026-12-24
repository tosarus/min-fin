# min-fin

Web-app for Mini Finance

## Project Info

### Tooling

React SPA built with [Vite][1], Express API server in `server/`, shared types and calc engine in `shared/`.

> yarn dev — client on :3000 (proxies `/api` to :3010), server on :3010
> yarn build — client + server into `dist/`
> yarn test — vitest
> yarn lint — ESLint and formatting
> yarn lock:public — point `yarn.lock` URLs back to the public registry; run after installing through a private npm mirror

GitHub runs lint, tests and the build on every push, see `.github/workflows/checks.yml` and the Actions tab.

### Deployment

[Heroku][3]. To push changes:

> git push heroku master

### Database

Postgres heroku instance. Get connection string as:

> heroku config | grep DATABASE_URL

Add `PGSSLMODE=no-verify ` to .env

Pending migrations run on every server start. Add `RUN_MIGRATIONS=skip` to .env to disable that, e.g. when developing against the Heroku database.

### Authentication

[Auth0][4]. Get settings as:

> heroku config | grep AUTH0

### Known limitations

- **Removed bank accounts and cards.** Their transactions can't be deleted, and changing the amount of one doesn't update the category history. When fixing the delete, leave editing alone: the leftover `cash_flows` rows still feed the category history.
- **Import.** Refunds are imported as spending, exported opening balances change sign, and an account without any transfer makes the import fail.
- **Request limit.** The API allows 100 requests per 15 minutes from one address, see `rateLimit` in `server/config.ts`.

### Credits

- [CashCash Desktop](https://github.com/Winbee/cashcash-desktop) by Samuel Gagnepain <cashcash.help@gmail.com>
- [routing-controllers](https://github.com/typestack/routing-controllers) by TypeStack

[1]: https://vitejs.dev/
[3]: https://www.heroku.com/
[4]: https://auth0.com/
