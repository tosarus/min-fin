import { createSelector } from '@reduxjs/toolkit';
import { Selectors as selectors } from './slices';

const activeWorkbook = createSelector(selectors.workbooks, selectors.profile, (workbooks, profile) =>
  workbooks?.find((wb) => wb.id === profile?.active_workbook)
);

const currentAccounts = createSelector(activeWorkbook, selectors.accounts, (activeWb, accounts) =>
  accounts?.filter((acc) => acc.workbook_id === activeWb?.id)
);

const currentAccountMap = createSelector(currentAccounts, (accounts) => new Map(accounts?.map((acc) => [acc.id, acc])));

const currentBudgets = createSelector(activeWorkbook, selectors.budgets, (activeWb, budgets) =>
  budgets?.filter((b) => b.workbook_id === activeWb?.id)
);

const currentCashFlows = createSelector(activeWorkbook, selectors.cashFlows, (activeWb, cashFlows) =>
  cashFlows?.filter((flow) => flow.workbook_id === activeWb?.id)
);

const currentTransactions = createSelector(activeWorkbook, selectors.transactions, (activeWb, transactions) =>
  transactions?.filter((tr) => tr.workbook_id === activeWb?.id)
);

const currentBankInfo = createSelector(activeWorkbook, selectors.loadedConnections, (activeWb, loaded) =>
  loaded && loaded.workbookId === activeWb?.id ? loaded : undefined
);

/** The banks of the active workbook, or undefined until they are loaded. */
const currentConnections = createSelector(currentBankInfo, (info) => info?.connections);

/** The transactions of the banks that aren't linked or skipped, newest first. */
const currentBankTransactions = createSelector(currentBankInfo, (info) => info?.transactions);

/** New users who need the approval of the signed-in admin. */
const requestedUsers = createSelector(selectors.userList, selectors.profile, (userList, profile) =>
  profile?.allowed && profile.is_admin ? userList.filter((user) => user.requested_by && !user.allowed) : []
);

export const Selectors = {
  ...selectors,
  activeWorkbook,
  currentAccounts,
  currentAccountMap,
  currentBankTransactions,
  currentBudgets,
  currentCashFlows,
  currentConnections,
  currentTransactions,
  requestedUsers,
};
