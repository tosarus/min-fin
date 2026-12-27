import React from 'react';
import { Input, Segmented } from 'antd';
import { useFormik } from 'formik';
import { EditorDialog, Field } from '../../common';
import { Account, getPublicAccountTypes } from '../../types';
import { accountTypeName, typeLabel } from '../utils';

interface AccountEditorProps {
  account: Partial<Account>;
  onClose: () => void;
  onSubmit: (account: Partial<Account>) => void;
  onRemove?: () => void;
}

export const AccountEditor = ({ account: { id, name = '', type }, onClose, onSubmit, onRemove }: AccountEditorProps) => {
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
  const canSubmit = !hasErrors() && isTouched();

  return (
    <EditorDialog
      title={`${id ? 'Edit' : 'Add'} ${accountTypeName(formik.values.type)}`}
      canSubmit={canSubmit}
      onClose={onClose}
      onSubmit={() => formik.handleSubmit()}
      removal={
        onRemove && {
          text: 'Its transactions stay, but show "(removed)" instead of this name. This can\'t be undone.',
          title: `Remove "${name}"?`,
          onRemove,
        }
      }>
      <Segmented
        block
        onChange={(type) => {
          formik.setFieldTouched('type', true, false);
          formik.setFieldValue('type', type);
        }}
        options={getPublicAccountTypes().map((type) => ({ label: typeLabel(type), value: type }))}
        style={{ gridColumn: '1 / -1' }}
        value={formik.values.type}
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
