# Plan: refresh the UI with antd

Status, 2026-12-26: steps 1 to 7 are done except for `yarn audit`, and so are the fixes from the review. Next are the checks before release, on PPE at `https://min-fin-ppe.onrender.com`, once `fixes` is pushed and deployed there. Color and phone layout are approved, and the app runs on Render, see [plan-hosting-and-auth.md](plan-hosting-and-auth.md).

## Goal

Give Min-Fin a modern look by replacing MUI with [Ant Design](https://ant.design/) 6, and make it usable on a phone.

- **On a computer, the layout stays the same**: header, side menu, columns and dialogs keep their places. Only the separate Transactions page goes away.
- **On a phone, there's a new layout** for the same features.

Mockup with made-up data: [Min-Fin color sketches](https://claude.ai/artifact/G2RastrYxorpPBKeGuyTm9) (private).

**Not included:** new features, dark mode, or changes to calculations.

Server changes:

- The Demo code is removed.
- `/api/public/info` replaces `/api/public/version`. The footer shows the commit from it, and on PPE also the branch.
- `APP_ENV` marks a test environment such as PPE.
- The Google profile picture is saved at sign-in, and the security policy allows pictures from Google.
- `/api/accounts/…/restore` brings back a removed account.
- Transactions of a removed bank account or card can be deleted, and changing them keeps Budgets right.
- A preview server with made-up data, for development only.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Library | antd 6 | Supports React 19, and uses `dayjs`, which the app already has |
| Forms | Keep Formik | The amount calculator and suggestions depend on it, so replacing it adds risk without changing the look |
| Colors | Indigo with neutral greys | Green and red stay reserved for amounts |
| Transactions page | Remove it from the menu | It shows the same list as the Accounts start page |
| Demo and Dashboard | Delete, including the Demo server code | Switched off and not used |
| Phone layout | Below 768 px wide, same app and addresses | One codebase, and it adapts when the window is resized |
| Font | Inter, served by the app | Clear numbers that line up in columns, and no outside requests |
| Delivery | `fixes` branch, one commit per step, merged to `master` when complete | Avoids a half-MUI, half-antd app in production |
| Trying it out | On PPE, a second Render service with a copy of the data | Works on a real phone without touching real data |

## Look

All colors live in one theme file, `src/theme.ts`, so they're easy to change.

| Use | Color |
|---|---|
| Main color: buttons, links, selected items | Indigo `#4F46E5` |
| Page background | `#F5F6FA` |
| Cards, header, side menu | `#FFFFFF` |
| Borders | `#E4E6EF` |
| Text / secondary text | `#1F2333` / `#5B6178` |
| Income, on track | `#15803D` |
| Spending, over budget | `#C81E1E` |
| Budget bar: behind on income or ahead on spending | `#F0A020` |
| Budget bar in a month that hasn't started | income green, spending red |

What will look different:

- **Header:** white with a thin border and a logo in the main color, instead of a solid blue bar.
- **Content:** white cards on a light grey page, with rounded corners and even spacing.
- **Tables:** light header row, more space between rows, and a highlight under the pointer.
- **Amounts:** medium weight and aligned digits, instead of bold italic.
- **Pending transactions:** a small "Pending" tag and grey row, instead of italic text. Only on the account pages, as before.
- **Tags:** shown next to the description in the transaction lists.
- **Loading:** a thin bar at the top, instead of dimming the page with large text over it.

## Phone layout

Today the accounts page places the side menu, a list at least 300 px wide and the transaction table next to each other, which doesn't fit on a phone.

| Part | On a phone |
|---|---|
| Header and side menu | Tabs at the bottom: Accounts, Budgets, Settings. Logout moves to Settings. |
| Accounts | One screen at a time: the account list first, then the account you tap, with a back button |
| Net Worth | Tapping it opens all transactions |
| Transaction table | A list: description, date and category on the left, amount and balance on the right. Details show when you open the transaction. |
| Budgets | One month at a time with arrows, and the plan as three figures instead of a sentence |
| Editors | Full screen, one column, with Save always visible at the bottom |

Rules:

- Everything you tap is at least 44 px high, and text in fields is at least 16 px, so iPhones don't zoom in.
- The amount field keeps the normal keyboard. Number keyboards have no `+`, `*`, `(` or `$` on most phones, which the calculator needs.
- The phone's back button returns to the account list, so each screen keeps its own address. `/accounts` is the list on a phone and `/transactions` shows all transactions. On a computer, `/transactions` redirects to `/accounts`.
- Between 768 and 1100 px wide, the computer layout is used with the side menu collapsed. When the transaction table gets less than 560 px, it becomes the same list as on a phone, because the columns don't fit.

## Size of the work

56 files use MUI, 5 of them in the unused Dashboard and Demo folders. The client is about 5,000 lines.

| MUI | antd |
|---|---|
| `AppBar`, `Toolbar`, custom side menu | `Layout`, `Menu` |
| `Box`, `Typography` and `sx` styles | `Flex`, `Typography`, `Card` and CSS modules |
| `Dialog` | `Modal` |
| `TextField` | `Input`, with labels above the field |
| `TextField type="date"` | `DatePicker`, on a phone its own date input |
| `ToggleButtonGroup` | `Segmented` |
| `Autocomplete` for accounts | `Select` with search and groups |
| `Autocomplete` for tags | `Select` in tags mode |
| `Table`, `TablePagination` | Our own `DataTable` with antd's `Pagination` |
| `Snackbar`, `Alert` | `notification`, `Alert` |
| `LinearProgress`, `Backdrop` | `Spin`, thin loading bar |
| MUI icons | `@ant-design/icons` |

## Steps

Each step ends with type-checks, lint, tests, a build and before/after screenshots for you to review.

### 1. Preparation (small, done)

- [x] Delete `src/layouts/Dashboard`: unused template code that no page links to.
- [x] Delete Demo: `src/layouts/Demo`, its store, client and shared types, `DemoController` and `server/demo`.
- [x] Remove Transactions from the menu and redirect its address to Accounts. The list itself stays, because Accounts uses it.
- [x] Add preview data: a small development-only server with made-up accounts, transactions and budgets, so every page opens without a database or login. Start it with `yarn dev`, see the README.
- [x] Take "before" screenshots of every page and dialog, on computer and phone widths.

### PPE (done)

1. In Render, open `min-fin-db` > **Info** > **Networking**, add the source `0.0.0.0/0` and save.
2. In a codespace on a branch that has the script, run `bash scripts/copy-to-ppe.sh`. It creates the database `min_fin_ppe` and copies the production data into it.
3. Remove the `0.0.0.0/0` source again.
4. Create a web service with these settings. Everything else is the same as in production.

| Setting | Value |
|---|---|
| Name | `min-fin-ppe` |
| Branch | `fixes` |
| Region | Oregon |
| Plan | Free. It sleeps after 15 minutes without use and takes about a minute to wake. |
| Auto-deploy | Off. Deploy with **Manual Deploy > Deploy latest commit**. |
| `DATABASE_URL` | The internal address of `min-fin-db`, with `min_fin_ppe` as the database name at the end |
| `SESSION_SECRET` | A new one |
| `APP_URL` | Leave it out. The app then uses the address that Render gives it. |
| `TRUST_PROXY` | `2` |
| `APP_ENV` | `PPE`. Marks the page and browser tab, and adds the branch to the footer. |
| `ADMIN_INIT_LIST`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Same as in production |

5. In Google, add the redirect address `https://min-fin-ppe.onrender.com/api/auth/callback`. If Render shows a different address for the service, use that one.

Chrome may show a "Dangerous site" warning for the `onrender.com` address, as it did for production. If that gets in the way, give PPE its own domain, `min-fin-ppe.aristos.dev`, the same way as in [A4 of the hosting plan](plan-hosting-and-auth.md), and set `APP_URL` to it.

Check that a transaction added on PPE does **not** show up in production.

### 2. Theme and page frame (medium, done)

- [x] Add antd, the icons, Inter and `src/theme.ts`. Until step 7, `src/muiTheme.ts` gave the parts that still used MUI the same colors and font.
- [x] Convert `App`, `Header`, `Navigation`, `Footer`, `LoginLogout`, `AjaxBackdrop` (now `LoadingBar`), `ReportSnackbar`, `Error` and the welcome, new-user and not-found pages.
- [x] Keep the collapsible side menu on a computer, and add the bottom tabs for phones.
- [x] Check that the content security policy allows antd's styles.

**Your review here matters most**, because colors, font and spacing carry through to everything after it.

### 3. Shared parts (medium, done)

- [x] `makeStyledTable` becomes a `DataTable` component, used by both transaction tables. It's a plain table with antd's paging, because the same component also shows a list on phones. The budget list has no paging or columns, so it's now a simple list.
- [x] `EditorDialog`, `AccountSelect`, `ArrayAutocomplete` (now `TagsSelect`), `EditableString`, `AmountSpan`, `Title`, `FlexLink`, and the file and download buttons.
- [x] The transaction, account and budget editors, moved here from steps 4 and 5 so that no dialog is half MUI, half antd.

`DataTable` keeps:

- paging with 25, 50 or 100 rows
- the details line under each transaction
- clicking a row to edit it
- the marking of pending rows
- the header staying visible while scrolling

On a phone, or when there's no room for the columns, the same component shows the rows as a list. `EditorDialog` is full screen there, so all editors get it at once.

### 4. Accounts and transactions (large, done)

- [x] Account list with groups, balances and net worth.
- [x] Account details.
- [x] Phone: separate list and account screens, with back navigation. Back returns to the page you came from, which can also be Budgets, and closes an open editor first.
- [x] Between 768 and 1100 px wide, the transaction table was wider than its space, so the amounts were cut off. Without room for the columns it's now a list (fixed after the review).
- [x] Correct misspelled labels, such as "Expence Categories" and "Beginning Balace" (done in step 3). The code says "Expense" too. Only the stored value is still `expence`, because changing it needs a data migration.
- [x] Transaction editor (done in step 3). These must keep working:
  - The amount is calculated with Enter, with the button in the field, or on Save, and the formula is copied to an empty Details field. Leaving the field never changes the text. An unfinished amount gets a red border and can't be saved.
  - The description suggests names already used with the selected account and category, the most used first.
  - A known description fills in the category, type, and for recurring ones the amount and tags.
  - "Save" stays disabled until the form is valid and something has changed.
  - A tag that was typed but not confirmed is kept when you leave the field.
- [x] In `AccountBudgetDetails`, turn the tag totals into a normal list first. The page of a category crashed for a month with tags in Safari older than 18.4.

### 5. Budgets (medium, done)

- [x] Month selector, summary, planning info and suggestions.
- [x] Phone: month arrows and the three-figure summary.
- [x] Progress bars keep the mark showing how far through the month you are. antd's `Progress` has no such mark, so our own bar stays and gets the new colors.

### 6. Settings (small, done)

- [x] User and workbook tables, import and export, also at phone width.
- [x] Make clickable "Yes/No" cells look clickable: a switch for Allowed and a "Make active" button for workbooks. Your own switch is locked, so that you can't take away your own access.
- [x] Ask for confirmation before removing a workbook, because it deletes everything in it. Removing a transaction, budget, account or category asks too.
- [x] List removed accounts and categories, and restore them. Bank accounts and cards also get their balance corrected, because transactions may have changed meanwhile.

### 7. Clean-up (small)

- [x] Remove `@mui/*`, `@emotion/*`, `src/muiTheme.ts`, the unused `LoadingDots` and any leftover styles.
- [x] Update the icons and the color in `manifest.json` and `index.html` (done early). The header gets the new logo in step 2.
- [x] Compare the download size. The main script is now 1,136 kB, or 368 kB compressed. Before the refresh it was 774 kB, or 246 kB compressed. That's accepted: loading Settings and Budgets only when they're opened would save about 7 kB.
- [ ] Check the result of `yarn audit` in GitHub Actions.
- [x] Raise the version in `package.json`, to 0.3.0.

## Checks before release

Automated:

- [x] All existing tests pass.
- [x] New tests for `DataTable` paging and for the transaction editor's suggestions. The calculator already has tests. Row clicks and the "Save" rules were compared with the old version in a browser, because testing them automatically needs extra packages.

By hand on PPE, **on a computer and on your phone**:

- [ ] Every page shows the same numbers as its "before" screenshot, and on a computer the same columns. Two differences are intended: the spending total on Budgets has no minus sign, and a spending category with more refunds than spending shows a negative amount.
- [ ] Nothing scrolls sideways at 360 px wide, and the back button works as expected.
- [ ] Add, edit and delete a transaction, a budget and an account.
- [ ] Enter `3x$12.99` and `$1,200+50` as amounts.
- [ ] Use the transaction editor with the keyboard only.
- [ ] Scroll and page through an account with many transactions.
- [ ] Type a date on a computer, such as `12/24/2026`, and pick one on your phone.
- [ ] Export the transactions, import the file into a new workbook and switch workbooks.

**Going back:** nothing in the database changes, so redeploying the previous version is enough.

## Risks

| Risk | What we do |
|---|---|
| A form behaves differently in a small way | Keep Formik, add editor tests before converting it |
| The date moves by a day | Keep dates as `YYYY-MM-DD` text and convert only inside the date field; add a test |
| The look isn't what you expected | Review after step 2, before most of the work |
| Phone and computer versions drift apart | They share the same components and data. Only the arrangement differs. |
| The branch falls behind `master` | Avoid other client changes meanwhile, or merge `master` in regularly |

## Later, not part of this plan

A Transactions page that is useful on its own, with search and filters by date, account, category and tag. These could also be added to the Accounts start page.
