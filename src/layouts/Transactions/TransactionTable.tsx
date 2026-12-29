import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { AmountSpan, DataColumn, DataTable, EntryCard, EntryDescription } from '../../common';
import { Selectors } from '../../store';
import { Transaction, dateOrderCompare, TransactionType } from '../../types';
import { parseTags } from '../Contract';
import { useSearch } from '../useSearch';
import { formatShortDate, getDisplayName, negateAmount } from '../utils';

interface TransactionTableProps {
  onAdd: () => void;
  onEdit: (tr: Transaction) => void;
}

export const TransactionTable = ({ onAdd, onEdit }: TransactionTableProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const transactions = useSelector(Selectors.currentTransactions) ?? [];
  const sortedTransactions = useMemo(() => [...transactions].sort(dateOrderCompare), [transactions]);

  const getName = (accountId: string) => getDisplayName(accountMap.get(accountId));
  const { found, search } = useSearch('all', sortedTransactions, (tr) => [getName(tr.account_from), getName(tr.account_to)]);

  const columns: DataColumn<Transaction>[] = [
    { title: 'Date', narrow: true, render: (tr) => formatShortDate(tr.date) },
    {
      title: 'Description',
      width: '40%',
      render: (tr) => <EntryDescription name={tr.description} detail={tr.detail} pending={false} tags={parseTags(tr.tag)} />,
    },
    { title: 'From', render: (tr) => getName(tr.account_from) },
    { title: 'To', render: (tr) => getName(tr.account_to) },
    { title: 'Amount', align: 'right', render: (tr) => <AmountSpan amount={getAmount(tr)} /> },
  ];

  const renderCard = (tr: Transaction) => {
    const names = [getName(tr.account_from), getName(tr.account_to)].filter(Boolean).join(' → ');
    return (
      <EntryCard
        amount={getAmount(tr)}
        info={`${formatShortDate(tr.date)} · ${names}`}
        name={tr.description}
        pending={false}
        tags={parseTags(tr.tag)}
      />
    );
  };

  return (
    <DataTable
      columns={columns}
      isMuted={() => false}
      items={found}
      listId="all"
      onAdd={onAdd}
      onEdit={onEdit}
      renderCard={renderCard}
      search={search}
      title="Transactions"
    />
  );
};

function getAmount(tr: Transaction) {
  return tr.type === TransactionType.Expense ? negateAmount(tr.amount) : tr.amount;
}
