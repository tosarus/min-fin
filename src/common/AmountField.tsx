import React, { useState } from 'react';
import { Button, Input } from 'antd';
import { CalculatorOutlined } from '@ant-design/icons';
import { calculateAmount } from '../types';
import styles from './AmountField.module.css';

interface AmountFieldProps {
  id: string;
  name: string;
  value: string;
  onBlur: React.FocusEventHandler;
  onCalculate: () => void;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
}

/**
 * Text field with a calculator: Enter or the button replaces the typed formula with its result.
 * Leaving the field never changes the text, a formula that can't be calculated is only marked.
 */
export const AmountField = ({ id, name, value, onBlur, onCalculate, onChange }: AmountFieldProps) => {
  // an unfinished formula isn't an error while it's still being typed
  const [typing, setTyping] = useState(false);
  const isValid = !!calculateAmount(value);

  const calculate = () => {
    setTyping(false);
    if (isValid) {
      onCalculate();
    }
  };

  return (
    <Input
      autoComplete="off"
      className={styles.amount}
      id={id}
      name={name}
      onBlur={(e) => {
        setTyping(false);
        onBlur(e);
      }}
      onChange={(e) => {
        setTyping(true);
        onChange(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          calculate();
        }
      }}
      status={!typing && !isValid ? 'error' : undefined}
      suffix={
        <Button
          aria-label="Calculate"
          icon={<CalculatorOutlined />}
          onClick={calculate}
          // keeps the cursor in the field
          onMouseDown={(e) => e.preventDefault()}
          size="small"
          tabIndex={-1}
          title="Calculate (Enter)"
          type="text"
        />
      }
      value={value}
    />
  );
};
