import React from 'react';
import { Input, Segmented } from 'antd';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { EditorDialog, Field } from '../../common';
import { Selectors } from '../../store';
import { Account, getAssetAccountTypes, getBudgetAccountTypes, getPublicAccountTypes } from '../../types';
import { accountTypeName, isAccountUsed, typeLabel } from '../utils';

interface AccountEditorProps {
  account: Partial<Account>;
  /** Asks for the name and type of a removed account to bring it back. Without a type it was a bank account or a card. */
  restoring?: boolean;
  onClose: () => void;
  onSubmit: (account: Partial<Account>) => void;
  onRemove?: () => void;
}

export const AccountEditor = ({ account, restoring, onClose, onSubmit, onRemove }: AccountEditorProps) => {
  const { id, name = '', type } = account;
  const budgets = useSelector(Selectors.currentBudgets) ?? [];
  const transactions = useSelector(Selectors.currentTransactions) ?? [];
  const formik = useFormik({
    initialValues: { id, name, type },
    onSubmit,
    validate: (values) => {
      const errors = {} as Partial<Account>;
      if (!values.name) {
        errors.name = 'Required';
      }
      return errors;
    },
  });

  const hasErrors = () => !!Object.values(formik.errors).find((value) => !!value);
  const isTouched = () => !!Object.values(formik.touched).find((value) => !!value);
  const canSubmit = !hasErrors() && !!formik.values.type && (restoring || isTouched());
  const types = !restoring
    ? getPublicAccountTypes()
    : ([getAssetAccountTypes(), getBudgetAccountTypes()].find((group) => !type || group.some((t) => t === type)) ?? []);
  const hidden = getAssetAccountTypes().some((t) => t === type)
    ? 'Its balance no longer counts in Net Worth.'
    : 'Its budgets are hidden from Budgets, in past months too.';
  const action = restoring ? 'Restore' : id ? 'Edit' : 'Add';

  return (
    <EditorDialog
      title={`${action} ${formik.values.type ? accountTypeName(formik.values.type) : 'Account'}`}
      canSubmit={canSubmit}
      submitText={restoring ? 'Restore' : undefined}
      onClose={onClose}
      onSubmit={() => formik.handleSubmit()}
      removal={
        onRemove && {
          text:
            id && isAccountUsed(id, transactions, budgets)
              ? `Its transactions stay, but show "(removed)" instead of this name. ${hidden} You can restore it in Settings.`
              : "It has no transactions or budgets, so it will be deleted. This can't be undone.",
          title: `Remove "${name}"?`,
          onRemove,
        }
      }>
      {restoring && !type && (
        <div style={{ gridColumn: '1 / -1' }}>
          Was it a bank account or a credit card? Choose the type, it wasn&apos;t kept.
        </div>
      )}
      <Segmented
        block
        onChange={(type) => {
          formik.setFieldTouched('type', true, false);
          formik.setFieldValue('type', type);
        }}
        options={types.map((type) => ({ label: typeLabel(type), value: type }))}
        style={{ gridColumn: '1 / -1' }}
        // with undefined the first one would look selected
        value={formik.values.type ?? ''}
      />
      <Field id="name" label="Name" wide>
        <Input
          autoComplete="off"
          id="name"
          placeholder={formik.errors.name}
          status={formik.errors.name ? 'error' : undefined}
          {...formik.getFieldProps('name')}
          onChange={(e) => {
            formik.setFieldTouched('name', true, false);
            formik.handleChange(e);
          }}
        />
      </Field>
    </EditorDialog>
  );
};
