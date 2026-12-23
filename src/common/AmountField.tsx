import React, { useState } from 'react';
import CalculateOutlined from '@mui/icons-material/CalculateOutlined';
import { IconButton, InputAdornment, TextField, TextFieldProps } from '@mui/material';
import { calculateAmount, CalculatedAmount } from '../types';

type AmountFieldProps = Omit<TextFieldProps, 'value' | 'error'> & {
  value: string;
  onCalculate: (result: CalculatedAmount) => void;
};

/**
 * Text field with a calculator: Enter or the button replaces the typed formula with its result.
 * Leaving the field never changes the text, a formula that can't be calculated is only marked.
 */
export const AmountField = ({ value, onCalculate, onChange, onBlur, ...props }: AmountFieldProps) => {
  // an unfinished formula isn't an error while it's still being typed
  const [typing, setTyping] = useState(false);

  const calculate = () => {
    setTyping(false);
    const result = calculateAmount(value);
    if (result) {
      onCalculate(result);
    }
  };

  return (
    <TextField
      label="Amount"
      {...props}
      value={value}
      error={!typing && !calculateAmount(value)}
      onChange={(e) => {
        setTyping(true);
        onChange?.(e);
      }}
      onBlur={(e) => {
        setTyping(false);
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          calculate();
        }
      }}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                size="small"
                title="Calculate (Enter)"
                aria-label="Calculate"
                tabIndex={-1}
                // keeps the cursor in the field
                onMouseDown={(e) => e.preventDefault()}
                onClick={calculate}>
                <CalculateOutlined />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
};
