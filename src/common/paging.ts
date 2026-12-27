export const PAGE_SIZES = [25, 50, 100];

export interface Paging {
  /** The list that is open, for example the account. Another list starts at its first page. */
  listId: string;
  page: number;
  pageSize: number;
}

/** The page to show. It's an earlier one when the list got shorter, so the table is never empty by mistake. */
export const getCurrentPage = (paging: Paging, listId: string, count: number) => {
  const lastPage = Math.max(1, Math.ceil(count / paging.pageSize));
  return paging.listId === listId ? Math.min(paging.page, lastPage) : 1;
};

export const getPageItems = <T>(items: T[], page: number, pageSize: number) =>
  items.slice((page - 1) * pageSize, page * pageSize);
