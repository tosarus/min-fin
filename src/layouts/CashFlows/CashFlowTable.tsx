import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useRoute } from 'wouter';
import { AmountSpan, DataColumn, DataTable, EntryCard, EntryDescription } from '../../common';
import { Selectors } from '../../store';
import { Account, CashFlow, dateOrderPendingCompare, getAssetAccountTypes } from '../../types';
import { parseTags } from '../Contract';
import { Routes } from '../listViews';
import { useSearch } from '../useSearch';
import { formatShortDate, getDisplayName, getFlowAccountFilter, parseMonth, withinMonthFilter } from '../utils';

interface CashFlowTableProps {
  account: Account;
  onAdd: () => void;
  onEdit: (flow: CashFlow) => void;
}

export const CashFlowTable = ({ account, onAdd, onEdit }: CashFlowTableProps) => {
  const [, params] = useRoute(Routes.AccountsView);
  const month = parseMonth(params?.month);
  const accountMap = useSelector(Selectors.currentAccountMap);
  const cashFlows = useSelector(Selectors.currentCashFlows) ?? [];
  const sortedCashFlows = useMemo(() => sortCashFlows(cashFlows, account, month), [account, cashFlows, month]);
  const isAsset = getAssetAccountTypes().includes(account.type);

  const getCategory = (flow: CashFlow) => getDisplayName(accountMap.get(isAsset ? flow.other_account_id : flow.account_id));
  // stays when going to another month
  const { found, search } = useSearch(account.id, sortedCashFlows, (flow) => [getCategory(flow)]);

  const columns: DataColumn<CashFlow>[] = [
    { title: 'Date', narrow: true, render: (flow) => formatShortDate(flow.date) },
    {
      title: 'Description',
      width: '40%',
      render: (flow) => (
        <EntryDescription name={flow.description} detail={flow.detail} pending={flow.pending} tags={parseTags(flow.tag)} />
      ),
    },
    { title: isAsset ? 'Category' : 'Account', render: getCategory },
    { title: 'Amount', align: 'right', render: (flow) => <AmountSpan amount={flow.amount} /> },
  ];
  if (isAsset) {
    columns.push({ title: 'Balance', align: 'right', render: (flow) => <AmountSpan noColor amount={flow.balance} /> });
  }

  const renderCard = (flow: CashFlow) => (
    <EntryCard
      amount={flow.amount}
      balance={isAsset ? flow.balance : undefined}
      info={[formatShortDate(flow.date), getCategory(flow)].filter(Boolean).join(' · ')}
      name={flow.description}
      pending={flow.pending}
      tags={parseTags(flow.tag)}
    />
  );

  return (
    <DataTable
      columns={columns}
      isMuted={(flow) => flow.pending}
      items={found}
      listId={`${account.id} ${month}`}
      onAdd={onAdd}
      onEdit={onEdit}
      renderCard={renderCard}
      search={search}
      title="Transactions"
    />
  );
};

function sortCashFlows(cashFlows: CashFlow[], account: Account, month?: string) {
  if (month) {
    cashFlows = cashFlows.filter(withinMonthFilter(month));
  }
  return cashFlows.filter(getFlowAccountFilter(account.type, account.id)).sort(dateOrderPendingCompare);
}
