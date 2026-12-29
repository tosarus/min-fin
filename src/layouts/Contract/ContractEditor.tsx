import React, { useMemo } from 'react';
import { Checkbox, Flex, Input, Segmented } from 'antd';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { AccountSelect, AmountField, DateField, EditorDialog, Field, TagsSelect } from '../../common';
import { Selectors } from '../../store';
import { calculateAmount, CashFlow, dateOrderCompare, TransactionType } from '../../types';
import {
  formatShortDate,
  getAccountIdsByCategory,
  getAccountType,
  getAssetAccountIds,
  transactionTypes,
  typeLabel,
} from '../utils';
import { Contract, parseTags, withCalculatedAmount } from './Contract';
import { DescriptionInput } from './DescriptionInput';
import { applySuggestion, buildSuggestions, getOtherNames, getPopularNames } from './suggestions';

interface ContractEditorProps {
  contract: Contract;
  onClose: () => void;
  onSubmit: (contract: Contract) => void;
  onRemove: (id?: string) => void;
}

const buildTagOptions = (cashFlows: CashFlow[]) => {
  const tags = new Set<string>();
  cashFlows.forEach((f) => parseTags(f.tag).forEach((t) => tags.add(t)));
  return [...tags];
};

export const ContractEditor = ({ contract, onClose, onSubmit, onRemove }: ContractEditorProps) => {
  const accounts = useSelector(Selectors.currentAccounts) ?? [];
  const cashFlows = useSelector(Selectors.currentCashFlows) ?? [];
  const latestFlows = useMemo(() => [...cashFlows].sort(dateOrderCompare), [cashFlows]);
  const suggestions = useMemo(() => buildSuggestions(latestFlows), [latestFlows]);
  const tagOptions = useMemo(() => buildTagOptions(cashFlows), [cashFlows]);

  const formik = useFormik({
    initialValues: contract,
    onSubmit: (values) => onSubmit(withCalculatedAmount(values)),
    validate: (values) => {
      const errors = {} as Partial<Contract>;
      if (!values.account) {
        errors.account = 'Required';
      }
      if (!values.date) {
        errors.date = 'Required';
      }
      if (!values.description) {
        errors.description = 'Required';
      }
      if (!values.otherAccount && values.type !== TransactionType.Opening) {
        errors.otherAccount = 'Required';
      }
      if (!calculateAmount(values.amount)) {
        errors.amount = 'Invalid';
      }
      return errors;
    },
  });
  const { errors, values } = formik;

  const names = useMemo(
    () => getPopularNames(latestFlows, values.account, values.otherAccount),
    [latestFlows, values.account, values.otherAccount]
  );

  const accountType = getAccountType(accounts, values.account);
  const otherNames = useMemo(
    () => getOtherNames(latestFlows, suggestions, values.account, accountType),
    [latestFlows, suggestions, values.account, accountType]
  );

  // changes the values in one step, so that they are validated together
  const update = (changed: Partial<Contract>) => {
    Object.keys(changed).forEach((name) => formik.setFieldTouched(name, true, false));
    formik.setValues({ ...values, ...changed });
  };

  const handleCalculate = () => {
    update(withCalculatedAmount(values));
  };

  /** Fills in the rest from the last transaction with the description, unless there's a category already. */
  const handleDescription = (description: string) => {
    if (values.type === TransactionType.Opening || values.otherAccount) {
      return;
    }
    const suggestion = suggestions.get(description);
    if (suggestion) {
      formik.setValues(applySuggestion({ ...values, description }, suggestion, accountType));
    }
  };

  const handleDescriptionBlur = (e: React.FocusEvent) => {
    formik.handleBlur(e);
    handleDescription(values.description);
  };

  // the saved values, not the ones being edited
  const removal = contract.id
    ? {
        text: `${formatShortDate(contract.date)}, ${contract.amount}. This can't be undone.`,
        title: `Remove "${contract.description}"?`,
        onRemove: () => onRemove(contract.id),
      }
    : undefined;

  const hasErrors = () => !!Object.values(errors).find((value) => !!value);
  const isTouched = () => !!Object.values(formik.touched).find((value) => !!value);
  const canSubmit = !hasErrors() && (formik.dirty || isTouched());

  return (
    <EditorDialog
      title={`${contract.id ? 'Edit' : 'Add'} Transaction`}
      canSubmit={canSubmit}
      onClose={onClose}
      onSubmit={() => formik.handleSubmit()}
      removal={removal}>
      <Field id="account" label="Account" wide>
        <AccountSelect
          id="account"
          error={errors.account}
          onChange={(account) => update({ account })}
          options={getAssetAccountIds(accounts)}
          value={values.account}
        />
      </Field>
      <Segmented
        block
        onChange={(type) => update({ type, otherAccount: '' })}
        options={transactionTypes().map((type) => ({ label: typeLabel(type), value: type }))}
        style={{ gridColumn: '1 / -1' }}
        value={values.type}
      />
      <Field id="description" label="Description">
        <DescriptionInput
          error={errors.description}
          id="description"
          names={names}
          otherNames={otherNames}
          onBlur={handleDescriptionBlur}
          onChange={(description) => formik.setFieldValue('description', description)}
          onSelect={handleDescription}
          value={values.description}
        />
      </Field>
      <Field id="date" label="Date">
        <DateField id="date" onChange={(date) => update({ date })} value={values.date} />
      </Field>
      <Field id="otherAccount" label={values.type === TransactionType.Transfer ? 'Destination Account' : 'Category'}>
        <AccountSelect
          id="otherAccount"
          disabled={values.type === TransactionType.Opening}
          error={errors.otherAccount}
          onChange={(otherAccount) => update({ otherAccount })}
          options={getAccountIdsByCategory(accounts, values.account, values.type)}
          value={values.otherAccount}
        />
      </Field>
      <Field id="amount" label="Amount">
        <AmountField id="amount" {...formik.getFieldProps('amount')} onCalculate={handleCalculate} />
      </Field>
      <Field id="detail" label="Details" wide>
        <Input.TextArea id="detail" rows={2} {...formik.getFieldProps('detail')} />
      </Field>
      <TagsSelect onChange={(tags) => update({ tags })} options={tagOptions} value={values.tags} />
      <Flex gap={24} justify="end" style={{ gridColumn: '1 / -1' }}>
        <Checkbox checked={values.recurring} onChange={(e) => update({ recurring: e.target.checked })}>
          Recurring
        </Checkbox>
        <Checkbox checked={values.pending} onChange={(e) => update({ pending: e.target.checked })}>
          Pending
        </Checkbox>
      </Flex>
    </EditorDialog>
  );
};
