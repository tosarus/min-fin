import React, { useMemo, useState } from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useRoute } from 'wouter';
import { Title, useIsPhone } from '../../common';
import { Actions, Selectors } from '../../store';
import { AccountType, BudgetAccount, getBudgetAccountTypes } from '../../types';
import { MonthLinks } from '../MonthLinks';
import page from '../Page.module.css';
import { Links, Routes } from '../listViews';
import { getCurrentMonth, parseMonth, sameMonthFilter, withinMonthFilter } from '../utils';
import { BudgetEditor } from './BudgetEditor';
import { BudgetGroup } from './BudgetGroup';
import { BudgetPlanningInfo } from './BudgetPlanningInfo';
import styles from './Budgets.module.css';
import { MonthSelection } from './MonthSelection';

const getLink = (month: string) => (month === getCurrentMonth() ? Links.budgets() : Links.budgetsForMonth(month));

export const Budgets = () => {
  const budgets = useSelector(Selectors.currentBudgets) ?? [];
  const cashFlows = useSelector(Selectors.currentCashFlows) ?? [];
  const workbook = useSelector(Selectors.activeWorkbook);
  const dispatch = useDispatch();
  const isPhone = useIsPhone();
  const [editable, setEditable] = useState<Partial<BudgetAccount>>();
  const [, params] = useRoute(Routes.Budgets);
  const [, setLocation] = useLocation();
  const month = parseMonth(params?.month) ?? getCurrentMonth();

  const monthBudgets = useMemo(() => budgets.filter(sameMonthFilter(month)), [budgets, month]);
  const monthFlows = useMemo(() => cashFlows.filter(withinMonthFilter(month)), [cashFlows, month]);

  const handleAdd = () => {
    setEditable({ month });
  };

  const handlePlan = (account_id: string, amount: string) => {
    setEditable({ account_id, month, amount });
  };

  const handleEdit = (budget: BudgetAccount) => {
    setEditable(budget);
  };

  const handleClose = () => {
    setEditable(undefined);
  };

  const handleSubmit = (budget: Partial<BudgetAccount>) => {
    if (workbook) {
      dispatch(Actions.saveBudget({ workbookId: workbook.id, budget }));
    }
    setEditable(undefined);
  };

  const handleRemove = (budgetId?: string) => {
    if (workbook && budgetId) {
      dispatch(Actions.removeBudget({ workbookId: workbook.id, id: budgetId }));
    }
    setEditable(undefined);
  };

  const handleCopy = (type: AccountType) => {
    if (workbook) {
      dispatch(Actions.copyFromPrevious({ workbookId: workbook.id, type, month }));
    }
  };

  const editor = editable && (
    <BudgetEditor
      budget={editable}
      planned={monthBudgets}
      onClose={handleClose}
      onSubmit={handleSubmit}
      onRemove={handleRemove}
    />
  );

  const info = <BudgetPlanningInfo budgets={monthBudgets} month={month} onAdd={handleAdd} />;

  const groups = getBudgetAccountTypes().map((type) => (
    <BudgetGroup
      key={type}
      budgets={monthBudgets}
      cashFlows={monthFlows}
      type={type}
      month={month}
      onEdit={handleEdit}
      onPlan={handlePlan}
      onCopy={handleCopy}
    />
  ));

  if (isPhone) {
    return (
      <div className={page.screen}>
        {editor}
        <Title>
          Budgets
          <Button className={styles.add} onClick={handleAdd} type="link">
            Add category
          </Button>
        </Title>
        <div className={`${page.card} ${styles.months}`}>
          <MonthLinks month={month} getLink={getLink} />
        </div>
        {info}
        {groups}
      </div>
    );
  }

  return (
    <div className={`${page.page} ${styles.budgets}`}>
      {editor}
      <div className={styles.header}>
        <Title>Budgets</Title>
        <MonthSelection value={month} onChange={(m) => setLocation(getLink(m))} />
        {info}
      </div>
      {groups}
    </div>
  );
};
