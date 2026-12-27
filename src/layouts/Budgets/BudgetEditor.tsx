import React from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { AccountSelect, AmountField, AmountSpan, EditorDialog, Field } from '../../common';
import { Selectors } from '../../store';
import { Account, BudgetAccount, calculateAmount } from '../../types';
import { formatMonth, getBudgetAccountIds, positiveAmount } from '../utils';

interface BudgetEditorProps {
  budget: Partial<BudgetAccount>;
  planned: BudgetAccount[];
  onClose: () => void;
  onSubmit: (budget: Partial<BudgetAccount>) => void;
  onRemove: (budgetId?: string) => void;
}

export const BudgetEditor = ({ budget, planned, onClose, onSubmit, onRemove }: BudgetEditorProps) => {
  const accounts = useSelector(Selectors.currentAccounts) ?? [];
  const accountMap = useSelector(Selectors.currentAccountMap);

  const formik = useFormik({
    initialValues: { ...budget, amount: positiveAmount(budget.amount ?? '') },
    onSubmit: (values) => onSubmit({ ...values, amount: calculateAmount(values.amount)?.amount ?? values.amount }),
    validate: (values) => {
      const errors = {} as Partial<BudgetAccount>;
      if (!values.account_id) {
        errors.account_id = 'Required';
      }
      if (!calculateAmount(values.amount)) {
        errors.amount = 'Invalid';
      }
      return errors;
    },
  });

  const handleCalculate = () => {
    formik.setFieldTouched('amount', true, false);
    formik.setFieldValue('amount', calculateAmount(formik.values.amount)?.amount);
  };

  const idToAccount = (id: string) => accountMap.get(id)?.name ?? '';

  const removal = budget.id
    ? {
        text: `${positiveAmount(budget.amount ?? '')} in ${formatMonth(budget.month)}. The transactions stay.`,
        title: `Remove budget for ${idToAccount(budget.account_id ?? '')}?`,
        onRemove: () => onRemove(budget.id),
      }
    : undefined;

  const hasErrors = () => !!Object.values(formik.errors).find((value) => !!value);
  const isTouched = () => !!Object.values(formik.touched).find((value) => !!value);
  // an unplanned category comes with the amount, so it can be saved as it is
  const isSuggested = !budget.id && !!budget.account_id;
  const canSubmit = !hasErrors() && (isSuggested || formik.dirty || isTouched());

  return (
    <EditorDialog
      title={
        (!budget.id ? 'Add Budget' : 'Edit Budget') + (budget.account_id ? ` for ${idToAccount(budget.account_id)}` : '')
      }
      canSubmit={canSubmit}
      onClose={onClose}
      onSubmit={() => formik.handleSubmit()}
      removal={removal}>
      <Field id="account_id" label="Category">
        <AccountSelect
          id="account_id"
          disabled={!!budget.account_id}
          error={formik.errors.account_id}
          onChange={(value) => {
            formik.setFieldTouched('account_id', true, false);
            formik.setFieldValue('account_id', value);
          }}
          options={getUnplannedAccountIds(accounts, planned)}
          value={formik.values.account_id}
        />
      </Field>
      <Field id="amount" label="Amount">
        <AmountField id="amount" {...formik.getFieldProps('amount')} onCalculate={handleCalculate} />
      </Field>
      {!budget.id && budget.amount && (
        <div style={{ gridColumn: '1 / -1' }}>
          {budget.amount.includes('-') ? 'Spent ' : 'Earned '}
          <AmountSpan amount={budget.amount} />
          {` in ${formatMonth(budget.month)}`}
        </div>
      )}
    </EditorDialog>
  );
};

function getUnplannedAccountIds(accounts: Account[], planned: BudgetAccount[]) {
  const plannedIds = new Set(planned.map((b) => b.account_id));
  return getBudgetAccountIds(accounts).filter((id) => !plannedIds.has(id));
}
