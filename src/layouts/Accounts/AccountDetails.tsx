import React from 'react';
import { Button } from 'antd';
import { useRoute } from 'wouter';
import { BackButton, Title, useIsPhone } from '../../common';
import { Account, getAssetAccountTypes } from '../../types';
import { MonthLinks } from '../MonthLinks';
import page from '../Page.module.css';
import { Links, Routes } from '../listViews';
import { formatMonth, parseMonth } from '../utils';
import { AccountAssetDetails } from './AccountAssetDetails';
import { AccountBudgetDetails } from './AccountBudgetDetails';
import styles from './Accounts.module.css';

interface AccountDetailsProps {
  account: Account;
  onEdit: (account: Account) => void;
}

export const AccountDetails = ({ account, onEdit }: AccountDetailsProps) => {
  const [, params] = useRoute(Routes.AccountsView);
  const isPhone = useIsPhone();
  const month = parseMonth(params?.month);
  const isAsset = getAssetAccountTypes().includes(account.type);

  const edit = !month && (
    <Button className={styles.edit} onClick={() => onEdit(account)} type="link">
      Edit
    </Button>
  );
  const months = month && (
    <div className={styles.months}>
      <MonthLinks month={month} getLink={(m) => Links.accountsViewMonth(account.id, m)} />
    </div>
  );
  const figures = isAsset ? (
    <AccountAssetDetails account={account} />
  ) : (
    <AccountBudgetDetails account={account} month={month} />
  );

  if (isPhone) {
    return (
      <>
        <Title>
          <BackButton href={Links.accounts()} />
          {account.name}
          {edit}
        </Title>
        <section className={`${page.card} ${styles.details}`}>
          {months}
          {figures}
        </section>
      </>
    );
  }

  return (
    <section className={`${page.card} ${styles.details}`}>
      <Title>
        {month ? `${account.name} in ${formatMonth(month)}` : account.name}
        {edit}
        {months}
      </Title>
      {figures}
    </section>
  );
};
