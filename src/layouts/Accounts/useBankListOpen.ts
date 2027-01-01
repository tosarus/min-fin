import { useState } from 'react';
import { useMediaQuery } from '../../common';

const KEY = 'bankListOpen';
/** Not a phone, and high enough to show the account's own transactions below the list. */
const HAS_ROOM = '(min-width: 768px) and (min-height: 750px)';

/** Whether the list of bank transactions is open. It depends on the room, until one chooses. That's kept in this browser. */
export const useBankListOpen = () => {
  const hasRoom = useMediaQuery(HAS_ROOM);
  const [saved, setSaved] = useState(() => localStorage.getItem(KEY));
  const isOpen = saved ? saved === 'yes' : hasRoom;

  const toggleOpen = () => {
    const value = isOpen ? 'no' : 'yes';
    localStorage.setItem(KEY, value);
    setSaved(value);
  };

  return [isOpen, toggleOpen] as const;
};
