# Ideas for the next version

## Transaction search

Find transactions without paging through the whole list.

- [x] A search field above every list of transactions: all of them, an account's and a category's. It looks in the description, details, tags, amount, account and category.
- [ ] Filters for dates, account or category, and tag.
- No server or database changes: all transactions are already loaded in the browser.

## Sync with real bank accounts

Get new transactions from the bank instead of typing them, where the bank allows it. On demand, and each one is confirmed. See [plan-bank-sync.md](plan-bank-sync.md).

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
