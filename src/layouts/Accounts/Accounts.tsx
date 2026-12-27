import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Redirect, Route, Switch, useRoute } from 'wouter';
import { BackButton, Title, useIsPhone } from '../../common';
import { Actions, Selectors } from '../../store';
import { Account, AccountType, getPublicAccountTypes } from '../../types';
import page from '../Page.module.css';
import { TransactionList } from '../Transactions';
import { Links, Routes } from '../listViews';
import { AccountEditor } from './AccountEditor';
import { AccountList } from './AccountList';
import { AccountPage } from './AccountPage';
import styles from './Accounts.module.css';
import { PhoneAccountList } from './PhoneAccountList';

export const Accounts = () => {
  const accounts = useSelector(Selectors.currentAccounts) ?? [];
  const workbook = useSelector(Selectors.activeWorkbook);
  const dispatch = useDispatch();
  const isPhone = useIsPhone();
  const [isList] = useRoute(Links.accounts());
  const [newType, setNewType] = useState<AccountType>();

  const handleSubmit = (account: Partial<Account>) => {
    if (workbook) {
      dispatch(Actions.saveAccount({ workbookId: workbook.id, account }));
    }
    setNewType(undefined);
  };

  const handleRemove = (account: Account) => {
    if (workbook) {
      dispatch(Actions.removeAccount({ workbookId: workbook.id, id: account.id }));
    }
  };

  const toList = <Redirect to={Links.accounts()} replace />;

  const accountRoute = (
    <Route path={Routes.AccountsView}>
      {(params) => {
        const account = accounts.find((acc) => acc.id === params.id);
        if (!account || !getPublicAccountTypes().includes(account.type)) {
          return toList;
        }
        return <AccountPage account={account} onRemove={handleRemove} onSubmit={handleSubmit} />;
      }}
    </Route>
  );

  const editor = newType && (
    <AccountEditor account={{ type: newType }} onClose={() => setNewType(undefined)} onSubmit={handleSubmit} />
  );

  if (isPhone) {
    const screen = `${page.screen} ${styles.withButton}`;
    return (
      <>
        {editor}
        {/* only hidden, so that it's in the same place after going back */}
        <div className={screen} hidden={!isList}>
          <PhoneAccountList accounts={accounts} onAdd={setNewType} />
        </div>
        {!isList && (
          <div className={screen}>
            <Switch>
              {accountRoute}
              <Route path={Routes.Transactions}>
                <Title>
                  <BackButton href={Links.accounts()} />
                  All transactions
                </Title>
                <TransactionList />
              </Route>
            </Switch>
          </div>
        )}
      </>
    );
  }

  return (
    <div className={`${page.page} ${styles.columns}`}>
      {editor}
      <AccountList accounts={accounts} onAdd={setNewType} />
      <div className={styles.right}>
        <Switch>
          {accountRoute}
          <Route path={Routes.Transactions}>{toList}</Route>
          <Route path={Links.accounts()}>
            <TransactionList />
          </Route>
        </Switch>
      </div>
    </div>
  );
};
