# Ideas for the next version

## Transaction search

Find transactions without paging through the whole list.

- [x] A search field above every list of transactions: all of them, an account's and a category's. It looks in the description, details, tags, amount, account and category.
- [ ] Filters for dates, account or category, and tag.
- No server or database changes: all transactions are already loaded in the browser.

## Sync with real bank accounts

Get new transactions from the bank instead of typing them, where the bank allows it.

- On demand for now: a "Sync" button on an account that is linked to a bank account. No automatic sync.
- Gets only what's new since the last sync.
- Then a reconciliation step: a list of the new bank transactions, each confirmed one by one. Balances change only after confirmation. For each one:
  - **Add** it, with a category suggested from earlier transactions with the same description. It can be edited first.
  - **Match** it to a transaction that was already typed in, suggested by amount and date.
  - **Skip** it, so that it isn't offered again.
- Unconfirmed transactions stay in the list for later.
- Needs a service that connects to banks, such as Plaid or SimpleFIN. To check first: which of the banks it supports, the price, and read-only access.
- Needs database changes, for the link to the bank account, and for the bank's transactions and what was decided about each. The access key has to be stored safely on the server.

## History and trends

See how balances, spending and budgets change over time, with charts.

- **Balances:** Net Worth and single accounts by month.
- **Income and spending:** by month or year, in total and by category or tag.
- **Budgets:** planned and actual amounts by month, and the categories that are often over budget.
- **Comparison:** a month with the previous one or the same month last year, and a year with the year before.
- Clicking a figure or a bar shows its transactions, together with the transaction search.
- No server or database changes: all the data is already loaded in the browser. Charts need a new package, which makes the download larger, so load it only on this page.

## User access (done)

- [x] Only invited people can sign in. Admins invite by email, make others admins, switch off access, and remove users with their workbooks, all in Settings.
- [x] Shared workbooks. The owner shares a workbook by email, and the other person can change everything in it, but not rename, remove or share it.
- [x] Sharing with somebody new adds them to the user list without access, until an admin approves them in Settings.
