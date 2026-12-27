import React, { useState } from 'react';
import { Button, Segmented } from 'antd';
import { DoubleLeftOutlined, DoubleRightOutlined } from '@ant-design/icons';
import {
  calculateMonthRange,
  formatMonth,
  formatShortMonth,
  getCurrentMonth,
  getNextMonth,
  getPreviousMonth,
} from '../utils';
import styles from './MonthSelection.module.css';

const MONTHS = 12;

interface MonthSelectionProps {
  value: string;
  onChange: (value: string) => void;
}

export const MonthSelection = ({ value, onChange }: MonthSelectionProps) => {
  const [lastMonth, setLastMonth] = useState(getCurrentMonth());
  const range = calculateMonthRange(MONTHS, lastMonth);
  // the month can also come from the address, for example of a bookmark
  const months = range.includes(value) ? range : calculateMonthRange(MONTHS, value);
  const last = months[months.length - 1];

  const prevMonth = getPreviousMonth(value);
  const nextMonth = getNextMonth(value);

  const handlePrevious = () => {
    setLastMonth(getPreviousMonth(last));
    onChange(prevMonth);
  };

  const handleNext = () => {
    setLastMonth(getNextMonth(last) || last);
    onChange(nextMonth);
  };

  return (
    <div className={styles.months}>
      <Button aria-label={formatMonth(prevMonth)} icon={<DoubleLeftOutlined />} onClick={handlePrevious} type="text" />
      <Segmented
        block
        className={styles.range}
        onChange={onChange}
        options={months.map((month) => ({ label: formatShortMonth(month), value: month }))}
        value={value}
      />
      <Button
        aria-label={nextMonth ? formatMonth(nextMonth) : 'No later month'}
        disabled={!nextMonth}
        icon={<DoubleRightOutlined />}
        onClick={handleNext}
        type="text"
      />
    </div>
  );
};
