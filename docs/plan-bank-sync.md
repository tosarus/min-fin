# Plan: sync with real bank accounts

Status, 2027-01-01: step 1 is built and works on PPE, also on a phone. Step 2 is built and tried in the preview and with the Sandbox. Next: try it on PPE, then with real banks.

**Goal:** less typing, and an easier search for the reason when a balance doesn't match: a transaction that was forgotten, or entered twice.

**An addition, not a replacement.** The bank's data is a second opinion:

- Transactions, balances, Pending and Posted work exactly as today. Sync never changes them, only you do.
- The bank's data is shown next to them, with tips. A difference is a hint, not an error. Nothing has to be reviewed, and nothing has to match.
- Sync is switched on for single accounts, where it works well. The others look as they do today, and nothing depends on the bank being reachable.

**Not now:** automatic sync, linking the bank's pending transactions, making the bank look for new data at once, importing files (see "Maybe later"), investments, other currencies than the dollar, sending money.

## The service: Plaid

A bank gives access only to companies with a contract, so there has to be a service in between. It must be simple for any user: no account at another site, nothing to copy and paste. With [Plaid][1], they press a button, choose the bank and sign in.

| | |
| --- | --- |
| Signing in | Many large banks use [their own page][2], so Plaid doesn't get the password. At other banks, it's typed into Plaid's window, and Plaid keeps it |
| Who sees the data | Plaid and Min Fin. Those who don't want that go on typing |
| New data | Plaid asks the bank [one to four times a day][3] |
| Price at first | Free on the Trial plan, for new teams in the US and Canada, with real banks |
| Limit | 10 connections ever, for all users together. One connection is one sign-in at a bank, with all its accounts. Removing it doesn't give it back |
| Price later | Per connection and month, without a minimum. Plaid shows the price only when applying. Other sites say about $0.25 to $0.60 |

Min Fin is registered at Plaid once, by you. Users don't need an account there.

## How it works

1. **Connect,** once for each bank: the owner of the workbook presses "Connect a bank" on the Connections page, chooses the bank and signs in. Then they choose the account in Min Fin for each bank account, and the date to start from, see "Choosing the accounts". The others are ignored.
2. **Sync:** a button on the page of a synced account. It gets what Plaid has for this bank, with all its accounts. "Sync all" on the Connections page does it for every bank. Each bank can be synced once in 2 minutes.
3. **Review:** the bank transactions that aren't linked yet are listed on the account page. For each one, link it to what you typed, add it with the usual editor, or skip it. Or leave it there.
4. **Compare:** the bank's balance is shown next to Posted. If they differ, the app lists what could be the reason.

Everyone who shares the workbook can sync and review, but only the owner connects and disconnects. Disconnecting keeps all your transactions, and what is linked or skipped.

## Database changes

Approved on 2026-12-31. Four new tables, nothing changes in the existing ones:

```sql
-- a sign-in at a bank
create table bank_connections (
  id               uuid primary key default uuid_generate_v1mc(),
  workbook_id      uuid not null references workbooks on delete cascade,
  plaid_item_id    text not null unique,   -- Plaid's id of this connection, to find it in Plaid's dashboard
  access_token     text not null,          -- encrypted
  institution_id   text not null,          -- Plaid's id of the bank
  institution_name text not null,
  synced_at        timestamptz,            -- when the last sync started
  updated_at       timestamptz,            -- when Plaid last reached the bank, so also the date of the balances
  error            text                    -- Plaid's code of the last error, such as ITEM_LOGIN_REQUIRED
);
create index on bank_connections (workbook_id);

-- an account at the bank
create table bank_accounts (
  id               uuid primary key default uuid_generate_v1mc(),
  connection_id    uuid not null references bank_connections on delete cascade,
  plaid_account_id text not null unique,
  name             text not null,
  mask             text,                   -- the last digits
  account_id       uuid unique references accounts on delete set null, -- in Min Fin, empty if it isn't synced
  start_date       date,                   -- chosen by the user, what the bank posted earlier is ignored
  cursor           text,                   -- how far it was read
  -- all below are empty if the bank doesn't tell
  balance_cent           integer,
  credit_limit_cent      integer,
  statement_date         date,             -- of the last statement
  statement_balance_cent integer,
  minimum_payment_cent   integer,
  payment_due_date       date              -- empty if no payment is expected
);
create index on bank_accounts (connection_id);

-- a transaction at the bank
create table bank_transactions (
  id                   uuid primary key default uuid_generate_v1mc(),
  workbook_id          uuid not null references workbooks on delete cascade,
  account_id           uuid not null references accounts on delete cascade, -- in Min Fin
  bank_account_id      uuid references bank_accounts on delete set null,    -- empty if from an earlier connection
  plaid_transaction_id text not null,
  posted_date          date not null,
  purchase_date        date,
  amount_cent          integer not null,   -- the sign as in Min Fin, not as at Plaid
  description          text not null,      -- the bank's text
  merchant             text,
  pending              boolean not null default false, -- at the bank, only counted
  skipped              boolean not null default false,
  removed              boolean not null default false, -- by the bank, kept because it's linked or skipped
  unique (account_id, plaid_transaction_id)
);
create index on bank_transactions (workbook_id, account_id);
create index on bank_transactions (bank_account_id);

-- which bank transactions belong to which transactions
create table bank_links (
  transaction_id      uuid not null references transactions on delete cascade,
  bank_transaction_id uuid not null references bank_transactions on delete cascade,
  primary key (transaction_id, bank_transaction_id)
);
create index on bank_links (bank_transaction_id);
```

- Bank transactions belong to the account in Min Fin, not to the connection. So the decisions survive when a bank is connected again.
- A transaction can have several bank transactions, and a bank transaction can belong to several transactions. A link has no amount.
- A link uses our own id of the bank transaction, because the bank's id can change.
- A transfer has links in both of its accounts.
- An account in Min Fin has at most one bank account.
- Rows are deleted together with their workbook or account.

## Review screens

### Choosing the accounts

After signing in at the bank, and later with "Change accounts":

```
 At the bank              In Min Fin           Start from
 Checking  ..1234         [Checking      v]    [Dec 18, 2026]   oldest Pending
 Card      ..5678         [Blue card     v]    [Dec 27, 2026]   last transaction
 Savings   ..9012         [Don't sync    v]
```

- **The start date is proposed for each account, and can be changed.** It's the day of the oldest Pending transaction, or of the last typed one if that is earlier. So what happened since then isn't missed, and what is still settling is found too. Transactions dated ahead don't count. Without any transactions, it's today.
- An earlier date is safe. What is already typed is only suggested for linking, so nothing is entered twice.
- It can be at most 90 days back, because that's the history asked for when connecting. A proposed date that is older is moved up.
- It's compared with the posting date. A purchase from before the start that posts after it is included.
- Accounts that aren't in dollars are left out, and so are loans and investments.
- It can be changed later. With an earlier date, the account is read again from the beginning. With a later one, bank transactions from before it leave the list, unless they are linked or skipped.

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
- The bank's pending transactions aren't in the list and can't be linked, because they are replaced when they post. Only their total is shown, next to the bank's balance. Some banks don't send them, and some may already include them in the balance.

**When only a part has settled.** A merged transaction has one Pending mark, but one purchase can be settled while the other one isn't. The mark stays a simple yes or no, and you decide. While it's Pending, the whole amount is missing in Posted, so the tip says: "Snacks is Pending, but the bank already has $4.00 of $6.00." That explains the difference, and nothing has to be corrected. The same goes for a transfer that has settled in only one of its accounts.

**Comparing amounts.** Since a link has no amount, the app compares totals: all the bank transactions that belong together, with all of yours in the same account.

## More from the bank

For a synced account, a line below the balances shows what else the bank tells. What it doesn't tell is left out:

```
 At the bank    Balance -$2,287.03    Pending -$42.10    Limit $5,000.00
 Statement      Dec 14, -$812.44   Minimum $35.00, due Jan 8
```

- **The balance** moves up next to Posted in step 3.
- **Pending** is the total of the bank's pending transactions. In the Sandbox, it matched what the bank gives as available, for a checking account and a card.
- **The statement and the minimum payment** are for credit cards. They are another product at Plaid, [Liabilities][13], which not all banks have. It's updated about once a day.
- The minimum is shown while the bank gives a due date. Plaid says that there is none when no payment is expected. Whether that's also so right after paying has to be seen with a real card.
- It's free on the Trial plan. On a paid plan it probably costs extra for each connection, and only [from the first use][14]. So it's asked for only if the connection has a credit card.
- The user agrees to it when connecting. So it has to be there from the first real bank on, otherwise they'd have to sign in again.

Nothing here changes your transactions or balances.

## Connections

The number of requests doesn't matter: Plaid allows [50 a minute][4] for each connection. The number of connections does.

- **Real banks are only read in production.** The preview has a made-up bank, and PPE uses Plaid's Sandbox, which is free and has test banks. So no connection is wasted on tests.
- **PPE gets a copy of what production has read.** `scripts/copy-to-ppe.sh` copies the bank transactions together with the typed ones, but not the access to the banks. So matching, splitting and merging can be tried there with real data, as often as needed: copying again brings back the start.
- **They are shared by all users.** Now there's only you. Before others use it, decide about paying, or limit who can connect. Nothing in the app enforces that, so it's in the last step.
- **Saved at once.** A connection counts as soon as the sign-in finishes. So it's saved before the accounts are chosen, and nothing is lost if the page is closed then. If saving fails, the connection isn't removed at Plaid, and the page tries again with the same sign-in: Plaid then returns the same connection, for 30 minutes. A request that arrives twice changes nothing.
- **Signing in again** repairs the same connection and [doesn't take a new one][5]. It's needed when the bank asks for it, or when the permission runs out. At some banks, the user chooses for how long it's valid.
- **Connecting the same bank twice** takes another connection, and [some banks][6] then switch off the first one. So the dialog first shows the banks that are already connected, and "Change accounts" for each.
- **Disconnecting** also removes the connection at Plaid, because it would be paid for otherwise. It asks first, since connecting again takes a new one.
- **Plaid comes first, then the database.** Deleting the row also deletes the access token, and without it the connection can't be removed at Plaid any more. So if Plaid can't be reached, nothing is deleted, and it can be tried again. If Plaid doesn't know the connection any more, that's fine too. The same goes for removing a workbook, or a user with their workbooks: all their connections are removed at Plaid before the database transaction starts.
- **If the token can't be used,** because `BANK_SECRET` or `PLAID_ENV` was changed, the connection can't be removed at Plaid. Then the app says so, and "Delete anyway" deletes only the row. It shows Plaid's id of the connection first, to have it removed by Plaid's support. An admin who removes a user gets the same question. Otherwise the connection, its workbook and its owner could never be removed.
- **If the settings are missing,** nothing with a bank can be removed, not even with "Delete anyway", because the tokens work again once the settings are back. To switch bank sync off for good, disconnect the banks first.

## The difficult parts

**The access token.** Together with Plaid's keys, it opens the transactions and balances of a bank. It doesn't expire.

- Encrypted in the database (AES-256-GCM) with a key that is only in Render's settings, `BANK_SECRET`. Plaid's own keys are only there too: `PLAID_CLIENT_ID` and `PLAID_SECRET_PRODUCTION`. A copy of the database alone opens nothing. Without these settings, the whole feature is hidden.
- It never goes to the browser, a log or an error message. The browser gets only short-lived tokens for Plaid's window.
- The app asks Plaid only for transactions and card statements, not for account numbers or for sending money.
- `scripts/copy-to-ppe.sh` empties the token in the copy on PPE. So syncing a copied bank there only says that the access can't be used, and disconnecting it deletes only the copy.

**Plaid's window.** It needs [a script from Plaid][7] in the page, and looser security rules than the app has today. So it gets a small page of its own, and the rest of the app stays as strict as it is. Some banks also return to this page after signing in, mostly on phones.

The banks' own pages open in a popup. Tried on 2026-12-31 in Chrome on a computer, with a Sandbox bank that has its own page:

- The app's header against popups from other sites (`Cross-Origin-Opener-Policy: same-origin`) doesn't get in the way, so it stays. The sign-in finished with it, and also with the looser `same-origin-allow-popups`.
- Plaid's guide asks for `'unsafe-inline'` scripts, but they aren't needed. It's enough to allow `https://cdn.plaid.com` for scripts and frames, and Plaid's server for connections.
- It also works on a phone. Not tried: Safari and Firefox on a computer. If the bank returns to the browser instead of the installed app, the sign-in has to be started again there.

An ad blocker can stop the script, so there has to be a message for that.

No new packages are needed: the script comes from Plaid, and the server uses `fetch`.

**Two dates.** A bank transaction has the day it was posted, and often also the day of the purchase. Both are stored:

- The purchase date is used for matching and for adding, because it's the one you type, and it decides the budget month. Without it, the posting date is used.
- The posting date is used for finding the same transaction again, and for comparing balances.
- Plaid sends days without a time, so there are no time zones to consider.

**Only changes are sent.** Plaid remembers how far each account was read, and [answers][8] with what was added, changed and removed since then.

- Each sync first asks for the [list of accounts][15] with their balances, and then for the changes of each synced account in it. The answer with the changes isn't enough: in the Sandbox, it left out accounts without news, and for an account of another connection it was just empty, without an error.
- The changes and the new position are saved together or not at all. Otherwise a failed sync would lose some, or add them twice.
- If the data changes while it's read, Plaid says so, and reading starts again from the last saved position.
- Each account has its own position. So one that is linked later, or gets an earlier start date, is read from the beginning, and the others aren't.
- An account without any transactions has no position yet. That's not the same as data that isn't there yet, which Plaid says separately.
- Right after connecting, the data isn't there yet. In the Sandbox it took a few seconds, and real banks can take longer. Plaid first has a part of the history, and [says][8] when all of it is there (`HISTORICAL_UPDATE_COMPLETE`). Until then, reading from the beginning saves nothing, neither transactions nor the position, and the list says "The bank is still being read" instead of "nothing new". "Nothing posted since …" only shows up when this account was read and the last sync worked.
- "Changed" doesn't mean that something visible changed. In the Sandbox, all transactions came as changed once, with the same day, amount and text. So the app compares them itself.
- How far back it goes is set when connecting, and can't be changed for that connection. The app asks for 90 days, which limits the start date.

**The same transaction twice.** Plaid's ids help, but don't cover everything:

| When | What Plaid sends | What we do |
| --- | --- | --- |
| A pending transaction posts | [A new transaction][9], and the pending one is removed | Pending ones are only counted |
| The bank corrects a transaction | A change with the same id | Update it. If it's linked, there's a tip that the amounts differ |
| A transaction is removed | Its id | Drop it if it's neither linked nor skipped. Otherwise keep it, with a tip |
| A bank is disconnected and connected again | Everything again, with new ids, also for the accounts | The rule below |

The rule: a new transaction is the same as a saved one, if the saved one was removed or came from an earlier connection, and both have the same posting date, amount and text. They are paired one to one, and only the id is replaced. So two equal purchases on one day stay two.

The rule fails if the date or the text changes together with the id. Then the transaction is offered again, but nothing is counted twice by itself, because nothing is added without you. To make it visible, the list warns if a transaction with the same amount and nearly the same date was already linked or skipped, and was removed.

**The sign.** At Plaid, money that leaves the account is above zero, and so is a card's debt. Both are turned around when they are saved. Amounts are rounded to cents, because some in the Sandbox had more digits.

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
| Undo a link or a skip, when the bank has removed the transaction meanwhile | It isn't back in the list, because the bank doesn't show it any more. It's dropped |
| Change an amount, a date or the Pending mark | Nothing. If the amounts differ now, there's a tip |

**When an account stops syncing.** That's the case with "Don't sync", another account in Min Fin, removing the account, and disconnecting the bank:

- Bank transactions that are neither linked nor skipped are dropped. Otherwise they would stay in a list that nobody updates.
- The linked and skipped ones stay, as from an earlier connection. If the same account is synced again, or a removed one is restored and synced again, they are recognized by the rule above.
- How far it was read is forgotten. So the next account in Min Fin gets everything from its start date on, not only what's new.

When an account is read again from the beginning, saved ones are updated and not added twice. Saved ones of the same days that don't come back count as removed. That's only right with the full history, which is why nothing is saved before it's there. Otherwise linked ones would get a wrong tip that the bank no longer shows them.

**When an account changes at the bank.** Plaid can [give an account a new id][15], for example after it's renamed. It would then stop getting transactions without a word.

- If a synced account is missing in Plaid's list of accounts, the app says which one, and marks it in "Change accounts".
- "Change accounts" opens Plaid's window for the same connection, so it doesn't take a new one. There, a new card can be added too.
- If the account is then chosen again under its new id, the old row is deleted. The rule above recognizes its transactions.

**Money coming in** isn't always income. On a card it's a payment or a refund. A refund is added as an expense with a negative amount.

**Names.** The bank's text looks like `SQ *CORNER GROCERY 0423`, not like the names you type, so today's suggestions won't find it. Instead, the app looks at what you did the last time with the same text, ignoring numbers, and proposes that name and category. The first time, it proposes the merchant's name, which Plaid often knows. This needs no further table.

**Two people at once.**

- Adding from the bank locks the workbook, as other changes do, and checks that the links are still the ones that the screen showed. The transaction and its links are saved by one request, together or not at all.
- The time of a sync is saved before Plaid is called, so a second person can't start another one for the same bank within 2 minutes.
- The workbook isn't locked during that call. A slow answer would block all saving in it.

## Steps

Each step can be tried in the preview with a made-up bank, and on PPE with the test banks of Plaid's Sandbox. Steps 3 and 4 can also be tried on PPE with a copy of real bank transactions, once step 2 has read them in production.

### 0. Register at Plaid

No changes to the app yet, and no bank is connected.

- [x] An account at <https://dashboard.plaid.com>, with the Sandbox.
- [x] Check in the Sandbox what this plan assumes, on 2026-12-31. The results are in "The difficult parts". Its banks and data are made up, so real banks can differ.
- [x] The [Trial plan][11], approved on 2026-12-31. Banks with their own page for signing in need no registration on it. "Get full access" in the dashboard is probably the paid plan, so don't choose it.
- [x] Whether a bank has its own page for signing in ("OAuth" at Plaid) can be asked from Plaid in the Sandbox. At other banks, Plaid gets the password.
- [ ] Choose the banks to connect. This can wait until the end of step 2. The others stay as they are.

The price isn't known yet. It only matters for more than 10 connections.

The keys are in the dashboard. The ones for real banks belong only in Render's settings. The Sandbox has its own secret, which can also be in the local `.env`. None of them belongs in a chat or in git.

### 1. Connect (medium)

- [x] The four tables.
- [x] The settings, the encryption, and the code that talks to Plaid, with a time limit and readable messages. Only `PLAID_ENV=production` uses real banks, with `PLAID_SECRET_PRODUCTION`. Otherwise it's the Sandbox, with `PLAID_SECRET_SANDBOX`.
- [x] Ask for the consent to card statements when connecting, though they are only read in step 2.
- [x] Run the new tables on PPE.
- [x] The page for Plaid's window, `/connections/sign-in`. Only this page may load Plaid's script. Tried in Chrome on a computer, with the real server and a test bank that has its own page.
- [x] Returning from the bank on a phone, tried on PPE.
- [x] After an error, that page tries again with the same sign-in, not with a new one, also when it was closed meanwhile.
- [x] A page "Connections", next to Accounts and Budgets, for the owner of the workbook: connect, choose accounts and their start dates, sign in again, disconnect. If a bank shows no accounts, loading them failed, so offer to load them again.
- [x] "Delete anyway" there, and for an admin who removes a user.
- [x] Made-up banks in the preview, each for something that can happen.
- [x] Removing an account, a workbook or a user also takes care of the new tables, and of the connections at Plaid. Test it with Plaid refusing, and with a token that can't be read.
- [x] `scripts/copy-to-ppe.sh` and README.

### 2. Sync (medium)

- [x] The Sync button, for one bank, and "Sync all" on the Connections page.
- [x] Reading the changes, with tests: a failure in the middle, a change while reading, an account linked later, a start date moved in both directions, an account that is linked to another one, an account that is gone at Plaid while others are fine, a sync with nothing new, and one with only a part of the history.
- [x] The rule for the same transaction, with tests for each case above.
- [x] The server reads the bank's pending total, the limit, the statement and the minimum payment.
- [x] Show them on the account page.
- [x] The list on the account page, read-only for now. On a phone it opens in place. There and in a low window it starts closed, and the browser remembers the last choice. Until step 3, the first line shows the number of transactions.
- [x] Show when Plaid last reached the bank, and errors such as a connection that needs a new sign-in. A broken connection must not look like "nothing new".
- [ ] **Try it with several real banks,** see "Release", because each has its quirks. Compare the lists with the banks' own sites for a week or two, before the large step 3. Note for each bank whether transactions are missing, how late they come, how often the purchase date is there, what the texts look like, and whether pending ones, limits and statements are there. Each quirk becomes a test with made-up data.
- [ ] Copy them to PPE for the next steps. It's the first run of the changed `scripts/copy-to-ppe.sh`.

### 3. Link and compare (large)

- [ ] Suggestions, Confirm, Skip and "Show all".
- [ ] The Link dialog, with several on both sides.
- [ ] The bank's balance next to Posted, and the tips under "Why?".
- [ ] The linked bank transactions in the usual editor.
- [ ] What happens when a transaction is removed or moved.
- [ ] Before saving links, check that they are still the ones that the screen showed, because two people can use it at once.
- [ ] Decisions made quickly one after another go through `callSave`, as other changes do.
- [ ] Tests: the example of A, B, C and D, also without B, and each tip.
- [ ] Try the suggestions and the Link dialog on PPE with the copied bank transactions.

First, because typing goes on, and because this already finds forgotten and double entries.

### 4. Add (medium)

- [ ] Add with the usual editor, "Add as one", and "Save and add the rest".
- [ ] Names and categories from earlier decisions. After a split, the parts are proposed without amounts.
- [ ] "Save and add the rest" saves its second part too, though the bank transaction is linked by then. The check is that the links are the ones that the screen showed, not that there are none.
- [ ] The number of bank transactions that aren't linked, next to the account in the list.
- [ ] Try splitting and merging on PPE with the copied bank transactions.
- [ ] The app allows 100 requests in 15 minutes. A long first review could reach that, so raise it if needed.

### 5. Release

Step 2 goes to production first, with several banks. Steps 3 and 4 can follow separately.

- [ ] Backup of the production database.
- [ ] `BANK_SECRET`, `PLAID_CLIENT_ID`, `PLAID_SECRET_PRODUCTION` and `PLAID_ENV=production` on Render. PPE has its own `BANK_SECRET`, and `PLAID_SECRET_SANDBOX` without `PLAID_ENV`.
- [ ] The address of the sign-in page in production, allowed in Plaid's dashboard.
- [ ] Connect one bank first, and check the proposed start dates and the first sync. If that works, connect the others right after, so that a mistake in connecting costs only one connection. They should differ: a checking account and cards, banks with their own page for signing in and, if you accept that Plaid gets the password, one without.
- [ ] Before anyone else gets access to the app: decide about the paid plan or a limit, and answer Plaid's questions about security, which come with it.

## Maybe later: files

For banks that Plaid doesn't have, and for those who don't want to connect a bank, a file downloaded from the bank could fill the same list. Only if typing them gets tiresome.

- OFX, QFX and QBO are nearly the same format. CSV looks different at each bank.
- The ids in a file can be useless. In [files from Chase][10], they were reported to be mostly zeros. So files need a rule of their own, by day, amount and text.

[1]: https://plaid.com/docs/account/billing/
[2]: https://plaid.com/docs/link/oauth/
[3]: https://plaid.com/docs/transactions/
[4]: https://plaid.com/docs/errors/rate-limit-exceeded/
[5]: https://plaid.com/docs/link/update-mode/
[6]: https://plaid.com/docs/link/duplicate-items/
[7]: https://plaid.com/docs/link/web/
[8]: https://plaid.com/docs/api/products/transactions/
[9]: https://plaid.com/docs/transactions/transactions-data/
[10]: https://community.quicken.com/discussion/7941080/chase-qfx-error-ol-221
[11]: https://support.plaid.com/hc/en-us/articles/39994173227159-What-is-the-Plaid-Trial-plan
[13]: https://plaid.com/docs/api/products/liabilities/
[14]: https://plaid.com/docs/link/initializing-products/
[15]: https://plaid.com/docs/api/accounts/
