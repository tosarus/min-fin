# Plan: turn off Heroku and Auth0

Status, 2026-12-27: waiting. The app runs on Render with its own database and Google sign-in, and version 0.3.0 is released there. Heroku still runs the older app from the `old-host` branch as a fallback, with its own copy of the data. Nothing keeps the two copies in sync.

**When:** from 2027-01-17, if Render has worked without problems until then.

**Until then:** enter data only on Render. Keep Auth0, because the app on Heroku signs in with it.

## 1. Check before deleting

- [ ] Nothing was entered only on Heroku. Compare the latest transactions in both apps, and add the missing ones on Render. The databases can't be merged.
- [ ] Bookmarks and phone shortcuts open `https://min-fin.aristos.dev`.
- [ ] Render has a recent backup of the production database.

## 2. Keep a last backup

- [ ] Create a backup of the Heroku database and download it.
- [ ] Check that the file is readable: `pg_restore --list <file>` shows `users`, `workbooks`, `accounts`, `transactions`, `cash_flows` and `budget_accounts`.
- [ ] Store it somewhere safe, **outside the project folder**. It holds all the data, and the repository is public.

## 3. Delete

**This can't be undone.** Do it in this order, so that the fallback works until the end:

- [ ] The Heroku app. Its database is deleted with it, so the old password stops working too.
- [ ] The Auth0 application, and the Auth0 account if nothing else uses it.
- [ ] Heroku's access to GitHub, under **Settings** > **Applications** in GitHub, if nothing else uses it.
- [ ] The `old-host` branch, on GitHub and locally.
- [ ] Check in Heroku's billing page that nothing is charged any more.

## 4. Clean up the code

Render uses none of this, so it can be done at any time:

- [ ] Delete `Procfile`.
- [ ] In `README.md`, remove Heroku from "Deployment" and the link at the end.
- [ ] In `server/server.ts`, reword the comment about Heroku's 30 seconds. The shutdown itself stays, because Render also stops the app with `SIGTERM`.
- [ ] Delete this plan.

## Afterwards

The fallback is then Render itself: go back to an earlier deploy, or restore the database from a backup.
