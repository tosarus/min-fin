import React, { useRef, useState } from 'react';
import { Button, Input } from 'antd';
import { flushSync } from 'react-dom';
import { CalendarOutlined } from '@ant-design/icons';
import styles from './DateField.module.css';
import { formatDateText, getPartAt, getPartRange, parseDateText, stepDate } from './dateText';
import { useIsPhone } from './useMediaQuery';

interface DateFieldProps {
  id: string;
  /** The date as YYYY-MM-DD text, which has no time and no time zone. It's empty while the typed text isn't a date. */
  value: string;
  onChange: (value: string) => void;
}

/** The phone's own calendar always fits the screen. */
const PhoneDateField = ({ id, value, onChange }: DateFieldProps) => (
  <Input
    className={styles.date}
    id={id}
    onChange={(e) => e.target.value && onChange(e.target.value)}
    type="date"
    value={value}
  />
);

const selectPart = (input: HTMLInputElement, part: number) => {
  const range = getPartRange(input.value, part);
  if (range) {
    input.setSelectionRange(...range);
  }
  return !!range;
};

/**
 * A date as mm/dd/yyyy text. Tab and "/" go to the next part, and the up and down keys change the part with the cursor.
 * The browser's own date field isn't used, because Chrome ignores "/" and reads 1/5 as December.
 */
const TextDateField = ({ id, value, onChange }: DateFieldProps) => {
  // the typed text stays as it is until leaving the field. The year is for a text without one.
  const [typed, setTyped] = useState<{ text: string; year: string }>();
  const [typing, setTyping] = useState(false);
  const calendar = useRef<HTMLInputElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);

  const changeText = (text: string) => {
    const year = typed?.year ?? value.slice(0, 4);
    setTyping(true);
    setTyped({ text, year });
    onChange(parseDateText(text, year));
  };

  const changeDate = (date: string) => {
    setTyped(undefined);
    onChange(date);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    // a click selects its own part
    if (pressed.current) {
      return;
    }
    // Shift+Tab comes from a later field, and goes through the parts backwards
    const input = e.currentTarget;
    const from = e.relatedTarget;
    const isBack =
      !!from &&
      !container.current?.contains(from) &&
      !!(input.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING);
    selectPart(input, isBack ? 2 : 0);
  };

  const handleClick = (e: React.MouseEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    // the browser places the cursor after the click, if the clicked part was selected
    setTimeout(() => {
      const { selectionEnd, selectionStart, value: text } = input;
      if (selectionStart !== null && selectionStart === selectionEnd) {
        selectPart(input, getPartAt(text, selectionStart));
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    const input = e.currentTarget;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const part = getPartAt(input.value, start);

    if (e.key === 'Tab') {
      // leaves the field after the last part, or before the first one
      if (selectPart(input, part + (e.shiftKey ? -1 : 1))) {
        e.preventDefault();
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (value) {
        // the new text has to be there before a part of it can be selected
        flushSync(() => changeDate(stepDate(value, part, e.key === 'ArrowUp' ? 1 : -1)));
        selectPart(input, part);
      }
    } else if (['/', '-', '.'].includes(e.key) && start === end && input.value[end] === '/') {
      e.preventDefault();
      selectPart(input, part + 1);
    }
  };

  return (
    <div className={styles.container} ref={container}>
      <Input
        autoComplete="off"
        id={id}
        onBlur={() => {
          pressed.current = false;
          setTyping(false);
          // a text that isn't a date stays, to be corrected
          if (value) {
            setTyped(undefined);
          }
        }}
        onChange={(e) => changeText(e.target.value)}
        onClick={handleClick}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onMouseDown={() => {
          pressed.current = true;
        }}
        onPaste={(e) => {
          // a whole date replaces everything, not only the selected part
          const date = parseDateText(e.clipboardData.getData('text'), value.slice(0, 4));
          if (date) {
            e.preventDefault();
            changeDate(date);
          }
        }}
        placeholder="mm/dd/yyyy"
        status={!typing && !value ? 'error' : undefined}
        suffix={
          <Button
            aria-label="Open calendar"
            icon={<CalendarOutlined />}
            onClick={() => calendar.current?.showPicker()}
            size="small"
            tabIndex={-1}
            title="Open calendar"
            type="text"
          />
        }
        value={typed?.text ?? formatDateText(value)}
      />
      <input
        aria-hidden
        className={styles.calendar}
        onChange={(e) => e.target.value && changeDate(e.target.value)}
        ref={calendar}
        tabIndex={-1}
        type="date"
        value={value}
      />
    </div>
  );
};

export const DateField = (props: DateFieldProps) => {
  const isPhone = useIsPhone();
  return isPhone ? <PhoneDateField {...props} /> : <TextDateField {...props} />;
};
