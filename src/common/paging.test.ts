import { describe, expect, it } from 'vitest';
import { getCurrentPage, getPageItems } from './paging';

describe('getCurrentPage', () => {
  const paging = { listId: 'checking', page: 3, pageSize: 25 };

  it('stays on the page while the list is the same', () => {
    expect(getCurrentPage(paging, 'checking', 100)).toBe(3);
    expect(getCurrentPage(paging, 'checking', 51)).toBe(3);
  });

  it('goes back when the page is gone, for example after a delete', () => {
    expect(getCurrentPage(paging, 'checking', 50)).toBe(2);
    expect(getCurrentPage(paging, 'checking', 0)).toBe(1);
  });

  it('starts another list at the first page', () => {
    expect(getCurrentPage(paging, 'savings', 100)).toBe(1);
  });
});

describe('getPageItems', () => {
  const items = [...Array(60).keys()];

  it('takes the items of one page', () => {
    expect(getPageItems(items, 1, 25)).toEqual(items.slice(0, 25));
    expect(getPageItems(items, 3, 25)).toEqual(items.slice(50));
    expect(getPageItems([], 1, 25)).toEqual([]);
  });
});
