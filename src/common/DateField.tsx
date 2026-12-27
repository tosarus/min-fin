import React from 'react';
import { DatePicker, Input } from 'antd';
import dayjs from 'dayjs';
import styles from './DateField.module.css';
import { DATE_FORMATS } from './dateFormats';
import { useIsPhone } from './useMediaQuery';

interface DateFieldProps {
  id: string;
  /** The date as YYYY-MM-DD text, which has no time and no time zone. */
  value: string;
  onChange: (value: string) => void;
}

export const DateField = ({ id, value, onChange }: DateFieldProps) => {
  const isPhone = useIsPhone();

  if (isPhone) {
    // the phone's own calendar always fits the screen
    return (
      <Input
        className={styles.date}
        id={id}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        type="date"
        value={value}
      />
    );
  }

  return (
    <DatePicker
      allowClear={false}
      format={DATE_FORMATS}
      id={id}
      onChange={(date) => date && onChange(date.format('YYYY-MM-DD'))}
      value={dayjs(value)}
    />
  );
};
