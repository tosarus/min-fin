export interface SearchItem {
  amount: string;
  description: string;
  detail?: string;
  tag?: string;
}

/**
 * Finds the items that have every typed word somewhere, in the same order. `getNames` is for the accounts and categories.
 * A number is also compared with the start of the amount, without its sign: 12 finds $12.50 and $1,200.00, but not $112.00.
 */
export const searchItems = <T extends SearchItem>(items: T[], query: string, getNames: (item: T) => string[]): T[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return items;
  }
  const searched = words.map((word) => {
    const isAmount = /^[-$]*\d[\d,]*(\.\d*)?$|^[-$]*\.\d+$/.test(word);
    return { word, amount: isAmount ? word.replace(/[-$,]/g, '').replace(/^\./, '0.') : undefined };
  });
  return items.filter((item) => {
    const text = [item.description, item.detail, item.tag, ...getNames(item)].join('\n').toLowerCase();
    const itemAmount = item.amount.replace(/[-$,]/g, '');
    return searched.every(({ word, amount }) => text.includes(word) || (!!amount && itemAmount.startsWith(amount)));
  });
};
