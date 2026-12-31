# Plan: sync with real bank accounts

Status, 2026-12-28: a proposal, nothing is built.

**Goal:** less typing, and an easier search for the reason when a balance doesn't match: a transaction that was forgotten, or entered twice.

**An addition, not a replacement.** The bank's data is a second opinion:

- Transactions, balances, Pending and Posted work exactly as today. Sync never changes them, only you do.
- The bank's data is shown next to them, with tips. A difference is a hint, not an error. Nothing has to be reviewed, and nothing has to match.
- Sync is switched on for single accounts, where it works well. The others look as they do today, and nothing depends on the bank being reachable.

**Not now:** automatic sync, the bank's pending transactions, importing files (see "Maybe later"), investments, other currencies than the dollar, sending money.

## Which service

A bank gives access only through a service in between. Checked on 2026-12-28:

| | [SimpleFIN Bridge][1] | [Plaid][2], Trial plan |
| --- | --- | --- |
| Price | $1.50 a month or $15 a year, plus tax | Free for new teams in the US and Canada |
| Banks | Up to 25, counted by bank, not by account | 10 connections ever, removed ones count too |
| Requests | About 24 a day, see "Request limits" | Not checked |
| New data | About once a day | One to four times a day |
| Connecting | Paste a token from their site | Their script runs in our page, and the app has to be registered |
| Transaction ids | Can change, see "The same transaction twice" | A posted transaction refers to its pending one |
| Bank password is kept by | MX, a company that SimpleFIN uses | Plaid |

**Recommendation: SimpleFIN.** It's one address to read from, and it's [read-only by design][3]. There's no script of another company in our page, and no connections to run out of. Plaid is the second choice, if SimpleFIN doesn't work well enough.

The bank's own access isn't an option. Banks open it to companies with a contract, not to one person.

## How it works

1. **Connect,** once: the owner of the workbook creates a token at SimpleFIN and pastes it in Settings. Then they choose which bank accounts to sync, the account in Min Fin for each, and the date to start from. The others are ignored.
2. **Sync:** a button on the pages of synced accounts. One request gets all of them, so it's the same button everywhere.
3. **Review:** the bank transactions that aren't linked yet are listed on the account page. For each one, link it to what you typed, add it with the usual editor, or skip it. Or leave it there.
4. **Compare:** the bank's balance is shown next to Posted. If they differ, the app lists what could be the reason.

Everyone who shares the workbook can sync and review, but only the owner connects and disconnects. Disconnecting keeps all transactions and links.

## Database changes

These need your approval. Four new tables, nothing changes in the existing ones:

| Table | Holds |
| --- | --- |
| `bank_connections` | Workbook, the encrypted access address, time of the last sync, last error |
| `bank_accounts` | Connection, SimpleFIN's ids of the bank connection and the account, name, the linked account in Min Fin, start date, the bank's balance and its date |
| `bank_transactions` | Account in Min Fin, the bank's id, both dates (purchase and posting), amount, description, whether it's skipped, and when the bank showed it last |
| `bank_links` | The bank transactions of each transaction in Min Fin: one row for each pair of ids |

- Bank transactions belong to the account in Min Fin, not to the connection. So the decisions survive when a bank is connected again.
- A transaction can have several bank transactions, and a bank transaction can belong to several transactions. A link has no amount.
- A link uses our own id of the bank transaction, because the bank's id can change.
- A transfer has links in both of its accounts.
- An account in Min Fin has at most one bank account.
- An account id is unique only within its bank connection at SimpleFIN, so both ids are stored.
- Rows are deleted together with their workbook or account.

## Review screens

### The list

Above the transactions of a synced account. It can be collapsed, and then only its first line stays:

```
 From the bank · 6 not linked                 Synced 2 hours ago  [Sync]
 ------------------------------------------------------------------------
 [ ] Dec 22  SQ *CORNER GROCERY 0423   -$23.14   Corner Grocery, Dec 22  [Confirm]
 [ ] Dec 21  BIG STORE 00012          -$100.00                           [Add]  ...
 [x] Dec 21  CANTEEN VENDING            -$1.50                           [Add]  ...
 [x] Dec 20  CANTEEN VENDING            -$2.00                           [Add]  ...
 [x] Dec 18  CANTEEN VENDING            -$1.00                           [Add]  ...

 3 selected, -$4.50   [Add as one]  [Link]  [Skip]
```

- **Confirm** links it to the suggested transaction. This is the usual case, because most are already typed. It also clears the Pending mark, as you would do by hand. If only one side of a transfer has settled, it asks first.
- **Add** opens the usual editor, filled in from the bank. Saving also links it. Nothing is added without the editor.
- **Link** and **Skip** are behind the three dots.
- **Add as one** is a merge: the editor opens with the total of the selected ones, and they all are linked to the new transaction.
- **"Save and add the rest"** is a split. This button is in the editor if the amount was lowered below the bank's. The editor opens again with what is left.
- "Show all" lists the linked and skipped ones too, to change them.
- On a phone, it's one line, "6 not linked", that opens the list as a page.

### The Link dialog

For everything that Confirm can't do: the bank's transactions on one side, yours on the other. Tick what belongs together:

```
 At the bank                           In Min Fin               [Search]
 [x] Dec 21  BIG STORE     -$100.00    [x] Dec 21  Weekly shopping  -$60.00
 [x] Dec 22  BIG STORE      -$20.00    [x] Dec 21  Kids' shoes      -$60.00
 [ ] Dec 17  FUEL STOP      -$56.07    [ ] Dec 16  Fuel Stop        -$56.07
 -------------------------------------------------------------------------
 -$120.00                              -$120.00                 Same amount

 [ ] Clear the Pending mark                              [Cancel]  [Save]
```

- One to one, a split, a merge, and both together are the same thing here.
- Different totals are shown, for example "$8.00 more at the bank", but they can be saved.
- "Clear the Pending mark" is offered if one of yours has it. It's ticked if the totals are equal, and you can change that.
- Ticking a linked transaction also ticks everything that is already linked with it, so the totals are right when a part arrives later.
- On a phone, the two sides are below each other.

### In the usual editor

A linked transaction shows its bank transactions, with "Unlink". If the amounts differ, there is a tip with a button:

```
 At the bank    Dec 21  DINER 0042   -$58.00                     Unlink
 The bank has $8.00 more.                             Change to $58.00
```

## Finding the difference

Posted stays what it is today: the balance without the transactions that you marked as Pending. For a synced account, the bank's balance is next to it:

```
 Balance        Posted         Pending      Bank, Dec 22
 -$2,383.17     -$2,323.53     -$59.64      -$2,287.03
                                            $36.50 different   Why?
```

It isn't red, and it doesn't ask for anything. **Why?** opens a list of tips:

| Tip | Usually means |
| --- | --- |
| At the bank, not linked here | Forgotten, or not reviewed yet |
| Here, not at the bank, and not Pending | Entered twice, a wrong account, or not settled yet |
| Here twice with the same amount and nearly the same date, but only once at the bank | Entered twice |
| Linked, but the amounts differ | A tip, a typing mistake, or a part that hasn't arrived |
| Linked and settled, but still Pending here | The mark was forgotten |
| Linked, but no longer shown by the bank | The bank replaced or cancelled it |
| Skipped | Left out on purpose |
| Dated after the bank's balance | Typed today, or entered ahead |

- If a single transaction has exactly the missing amount, it's shown first.
- Pairs that aren't linked, but would be suggested for each other, are set aside as "probably the same". Otherwise a forgotten one could be hidden among them.
- Except for the last one, the tips cover only the days of the bank's data, from the start date on. An older difference is only visible in the balance.
- **A difference can be normal.** Some banks hide a purchase while it's settling, or show it as pending and posted at the same time. The bank's balance can be a day old. So the dialog says how old the balance is, and that a small difference may go away in a day or two.
- The bank's pending transactions aren't fetched. That avoids seeing one twice, but one that is still pending there is missing here.

**When only a part has settled.** A merged transaction has one Pending mark, but one purchase can be settled while the other one isn't. The mark stays a simple yes or no, and you decide. While it's Pending, the whole amount is missing in Posted, so the tip says: "Snacks is Pending, but the bank already has $4.00 of $6.00." That explains the difference, and nothing has to be corrected. The same goes for a transfer that has settled in only one of its accounts.

**Comparing amounts.** Since a link has no amount, the app compares totals: all the bank transactions that belong together, with all of yours in the same account.

## Request limits

SimpleFIN's [limits][1], and what they mean here:

- **About 24 requests a day, not per bank or account.** One request gets all accounts of all banks, so a sync normally takes one, however many accounts are synced.
- **At most 90 days per request.** The usual 60 days, with a few more at the edges, fit in one. A start date further back, or a long time without a sync, takes several.
- **Going over** first gives warnings, then the access is disabled, and the app has to be connected again. So Sync works once in 4 hours for the whole workbook, or an hour after a failed one. That leaves requests for connecting and for catching up.
- **Not documented:** whether the limit is per app or per subscription, which matters only if other apps use the same one. Also whether following a redirect counts.

Requests for a single account have a separate limit. We don't need them.

## The difficult parts

**The access address.** It opens the transactions and balances of all connected banks, so it's the most sensitive thing the app would hold.

- Encrypted in the database (AES-256-GCM) with a key that is only in Render's settings, `BANK_SECRET`. Without this setting, the whole feature is hidden.
- It never goes to the browser, a log or an error message. The user name and password in it are sent as a header, because Node's `fetch` refuses them in an address.
- A pasted token is itself an address that the server calls. So only `https` addresses at `simplefin.org` are accepted. A slow bank is answered with a [redirect to the same address][6] after about 45 seconds, so redirects are followed only within `simplefin.org`, and only a few times.
- `scripts/copy-to-ppe.sh` has to leave these tables empty on PPE, and leave them out when it compares the copy.
- If SimpleFIN refuses a pasted token, somebody else may have used it. The app says so, and asks to disable the token there, as the [protocol][3] requires.

**Two dates.** A bank transaction has the day it was posted, and often also the day of the purchase. Both are stored:

- The purchase date is used for matching and for adding, because it's the one you type, and it decides the budget month. Without it, the posting date is used.
- The posting date is used for finding the same transaction again, and for comparing balances.
- Only the day is real. SimpleFIN sends a point in time, in the examples found always noon in UTC, so the day has to be read in UTC.

**The same transaction twice.** The ids help, but can't be trusted alone. Reported cases:

| When | What changes | What we do |
| --- | --- | --- |
| A pending transaction posts | Usually the id, says [MX][7]. Often also the date, the text or the amount | Never ask for pending ones |
| A bank is removed at SimpleFIN and added again | All ids, also of the accounts | The rule below, after linking the accounts again |
| For no visible reason, reported for [Capital One][8] | Only the ids, for whole weeks. In [one app][4], this gave 114 duplicates in a day | The rule below |
| The bank corrects a transaction, seen with [Citi][9] | The id stays, but the amount, even its sign, and the text change | Update it. If it's linked, there's a tip that the amounts differ |

The rule, also used by the app that had the duplicates:

- Each sync asks for the last 60 days again. Some cards are updated only once a month, after the statement, so 30 days would miss purchases.
- It's [unclear which date][10] SimpleFIN filters by, and whether the last day is included. So the app asks for 5 days more on each side, as its developer advises. A saved transaction counts as gone only if both of its dates are within the 60 days.
- Saved transactions whose id is there again are settled first.
- The remaining saved ones are paired with the remaining new ones that have the same posting date, amount and text, one to one. Each pair is the same transaction, and only its id is replaced.
- So two equal purchases on one day stay two.
- A saved one that is gone and has no pair is dropped if it's neither linked nor skipped. Otherwise it would stay in the list next to its copy, and both could be added. If the bank sends it again, it's simply offered again.
- Nothing counts as gone if SimpleFIN reports an error for the account or its connection, or leaves the account out. The list may be incomplete then.

The rule fails if the date or the text changes together with the id. Then the transaction is offered again, but nothing is counted twice by itself, because nothing is added without you. To make it visible, the list warns if a transaction with the same amount and nearly the same date was already linked or skipped, and is gone.

**Matching.** A suggestion needs the same account, the same amount with its sign, and a date from 10 days before to 3 days after the bank's. Transactions that already have a link in this account are not suggested, so two equal purchases aren't both linked to the same one. The nearest date comes first. It's only a suggestion, and with several candidates you choose. In the Link dialog, you can pick any other transaction of the account, also with another amount.

**Splitting and merging.** One store purchase can be groceries and clothes here. Four purchases at a vending machine can be one "Snacks". Both can be combined. For example, the bank has A of $100 and B of $20, and you have C of $60, which is a part of A, and D of $60, which is the rest of A and all of B:

| In Min Fin | Its bank transactions |
| --- | --- |
| C, $60 | A |
| D, $60 | A, B |

A and B have $120, C and D too. As long as B hasn't arrived, the tip says that the bank has $20 less.

- The list and the dialog link all ticked ones with each other. So C would also get B, if all four are ticked at once. The totals are the same, so this doesn't matter for the tips.
- A transfer can be one of them, such as cash taken out at the store, or a return with the opposite sign.
- Suggested by themselves are only the clear cases with an equal total: typed transactions with the same name and date, or bank transactions with the same text and dates close to the typed one.
- A merged transaction has one date, so all of it counts in one budget month. The latest purchase is proposed, and you can change it.

**Transfers.** A card payment appears at the bank twice, once in each account. The first one is added as a transfer, and in the other account it's then suggested for linking. Otherwise it would be counted twice. The two sides can be days apart, and either can come first, so for transfers the dates may differ by 10 days in both directions.

**Changing your mind.** Links and skipping don't change any transaction, so they can be changed at any time. The other way round:

| What you do | What happens to the bank transaction |
| --- | --- |
| Remove a transaction | It loses the link. Without another one, it's back in the list. If the removed one was entered twice, the other one is suggested |
| Move a transaction to another account | The same |
| Change an amount, a date or the Pending mark | Nothing. If the amounts differ now, there's a tip |

**Removing a synced account** unlinks it first, so it isn't synced any more. If it's kept for its transactions, the decisions are kept too. After restoring, it can be linked again.

**Money coming in** isn't always income. On a card it's a payment or a refund. A refund is added as an expense with a negative amount.

**Names.** The bank's text looks like `SQ *CORNER GROCERY 0423`, not like the names you type, so today's suggestions won't find it. Instead, the app looks at what you did the last time with the same text, ignoring numbers, and proposes that name and category. This needs no further table.

**Two people at once.**

- Adding from the bank locks the workbook, as other changes do, and checks that the links are still the ones that the screen showed. The transaction and its links are saved by one request, together or not at all.
- The time of a sync is saved before SimpleFIN is called, so a second person can't start another one.
- The workbook isn't locked during that call. A slow bank would block all saving in it.

## Steps

Each step can be tried in the preview with a made-up bank, and on PPE with SimpleFIN's public demo data.

### 0. Try SimpleFIN

No changes to the app yet.

- [ ] **You:** subscribe for a month and connect the accounts you'd like to sync. Listed in their [search][5] doesn't mean that it works.
- [ ] A small script for you to run locally. For each account, it shows how far back the data goes, how old it is, and what is missing. It prints no amounts, texts or account numbers, and never the access address.
- [ ] It also shows how often the purchase date is there, and how many days it is from the posting date. Then the sign of card balances and card purchases, and accounts that aren't in dollars, because those can't be linked.
- [ ] Run it again after a few days, and count how many ids changed for the same date, amount and text.
- [ ] Choose the accounts to sync. Continue if at least the ones used most work well. The others stay as they are.

### 1. Connect (medium)

- [ ] The four tables, after your approval.
- [ ] `BANK_SECRET`, the encryption, and the code that talks to SimpleFIN, with a time limit. It asks for version 2 of the protocol, which has the detailed errors. Readable messages for a refused token, access that was revoked, and a subscription that ran out.
- [ ] A "Bank" section in Settings: connect, choose accounts, disconnect. Disconnecting deletes the access address here, and tells you to also remove the app at SimpleFIN.
- [ ] Removing an account, a workbook or a user also takes care of the new tables.
- [ ] `scripts/copy-to-ppe.sh` and README.

### 2. Sync (medium)

- [ ] The Sync button, once in 4 hours for the workbook. New data comes about once a day anyway. If it's too early, it says when the next sync is possible.
- [ ] Show SimpleFIN's warnings, such as the one about too many requests.
- [ ] The rule for the same transaction, with tests for each case above.
- [ ] The list on the account page, read-only for now. This is the moment to compare it with the bank's own site.
- [ ] Show how old the bank's data is, and errors such as a connection that has to be renewed. A broken connection must not look like "nothing new".

### 3. Link and compare (large)

- [ ] Suggestions, Confirm, Skip and "Show all".
- [ ] The Link dialog, with several on both sides.
- [ ] The bank's balance next to Posted, and the tips under "Why?".
- [ ] The linked bank transactions in the usual editor.
- [ ] What happens when a transaction is removed or moved.
- [ ] Before saving links, check that they are still the ones that the screen showed, because two people can use it at once.
- [ ] Decisions made quickly one after another go through `callSave`, as other changes do.
- [ ] Tests: the example of A, B, C and D, also without B, and each tip.

First, because typing goes on, and because this already finds forgotten and double entries.

### 4. Add (medium)

- [ ] Add with the usual editor, "Add as one", and "Save and add the rest".
- [ ] Names and categories from earlier decisions. After a split, the parts are proposed without amounts.
- [ ] "Save and add the rest" saves its second part too, though the bank transaction is linked by then. The check is that the links are the ones that the screen showed, not that there are none.
- [ ] The number of bank transactions that aren't linked, next to the account in the list.
- [ ] The app allows 100 requests in 15 minutes. A long first review could reach that, so raise it if needed.

### 5. Release

- [ ] Backup of the production database.
- [ ] `BANK_SECRET` on Render, a new one, not the one from PPE.
- [ ] Start with one account and a start date of today. Add the others after a week or two.

## Maybe later: files

For accounts that can't be synced, a file downloaded from the bank could fill the same list. Only if typing them gets tiresome.

- OFX, QFX and QBO are nearly the same format. CSV looks different at each bank.
- The ids in a file can be useless. In [files from Chase][11], they were reported to be mostly zeros. The rule for the same transaction covers that too.

## Questions for you

1. **Are the four tables approved?** Needed for step 1.
2. **Only the owner connects banks?** Recommended. The others would still see the bank transactions of synced accounts.
3. **Is it fine that MX, the company SimpleFIN uses, keeps your bank login?** Only where the bank has no sign-in page of its own for it.

[1]: https://beta-bridge.simplefin.org/info/developers
[2]: https://plaid.com/docs/account/billing/
[3]: https://www.simplefin.org/protocol.html
[4]: https://github.com/we-promise/sure/issues/3436
[5]: https://beta-bridge.simplefin.org/search-institutions
[6]: https://github.com/simplefin/bridge-issues/issues/39
[7]: https://docs.mx.com/api-reference/platform-api/v20250224/transactions
[8]: https://github.com/simplefin/bridge-issues/issues/28
[9]: https://github.com/securo-finance/securo/issues/1398
[10]: https://github.com/simplefin/bridge-issues/issues/19
[11]: https://community.quicken.com/discussion/7941080/chase-qfx-error-ol-221
