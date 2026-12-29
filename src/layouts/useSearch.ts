import { useState } from 'react';
import { SearchItem, searchItems } from './utils';

/**
 * Search in a list of transactions. Another list, for example of another account, starts without it.
 * `getNames` gets the accounts and categories that the list shows.
 */
export const useSearch = <T extends SearchItem>(listId: string, items: T[], getNames: (item: T) => string[]) => {
  const [typed, setTyped] = useState({ listId, text: '' });
  if (typed.listId !== listId) {
    setTyped({ listId, text: '' });
  }

  return {
    found: searchItems(items, typed.text, getNames),
    search: { value: typed.text, onChange: (text: string) => setTyped({ listId, text }) },
  };
};
