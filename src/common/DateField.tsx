import React from 'react';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { useIsPhone } from './useMediaQuery';

interface DateFieldProps {
  id: string;
  /** The date as YYYY-MM-DD text, which has no time and no time zone. */
  value: string;
  onChange: (value: string) => void;
}

// the first one is shown, the others can be typed as well
const FORMATS = ['MMM D, YYYY', 'M/D/YYYY', 'M/D/YY', 'M/D', 'YYYY-MM-DD'];

export const DateField = ({ id, value, onChange }: DateFieldProps) => {
  const isPhone = useIsPhone();
  return (
    <DatePicker
      allowClear={false}
      format={FORMATS}
      id={id}
      // no keyboard over the calendar
      inputReadOnly={isPhone}
      onChange={(date) => date && onChange(date.format('YYYY-MM-DD'))}
      value={dayjs(value)}
    />
  );
};
