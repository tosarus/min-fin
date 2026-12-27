import React, { useEffect, useRef, useState } from 'react';
import { Pagination } from 'antd';
import styles from './DataTable.module.css';
import { getCurrentPage, getPageItems, PAGE_SIZES, Paging } from './paging';
import { useIsPhone } from './useMediaQuery';

export interface DataColumn<T> {
  align?: 'right';
  /** The column is only as wide as its content. */
  narrow?: boolean;
  render: (item: T) => React.ReactNode;
  title: string;
  width?: string;
}

interface DataTableProps<T> {
  columns: DataColumn<T>[];
  isMuted: (item: T) => boolean;
  items: T[];
  listId: string;
  onEdit: (item: T) => void;
  /** One item on a phone, where the table becomes a list. */
  renderCard: (item: T) => React.ReactNode;
}

export function DataTable<T>({ columns, isMuted, items, listId, onEdit, renderCard }: DataTableProps<T>) {
  const isPhone = useIsPhone();
  const scroller = useRef<HTMLDivElement>(null);
  const [paging, setPaging] = useState<Paging>({ listId, page: 1, pageSize: PAGE_SIZES[0] });
  const { pageSize } = paging;
  const page = getCurrentPage(paging, listId, items.length);
  const pageItems = getPageItems(items, page, pageSize);

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [listId, page, pageSize]);

  const handlePaging = (newPage: number, newSize: number) => {
    setPaging({ listId, page: newSize === pageSize ? newPage : 1, pageSize: newSize });
  };

  const rowClass = (item: T) => `${styles.row} ${isMuted(item) ? styles.muted : ''}`;

  return (
    <div className={styles.card}>
      <div className={styles.scroller} ref={scroller}>
        {isPhone ? (
          pageItems.map((item, i) => (
            <button key={i} className={rowClass(item)} data-row={i} onClick={() => onEdit(item)} type="button">
              {renderCard(item)}
            </button>
          ))
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                {columns.map(({ align, title, width }) => (
                  <th key={title} style={{ textAlign: align, width }}>
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageItems.map((item, i) => (
                <tr key={i} className={rowClass(item)} data-row={i} onClick={() => onEdit(item)}>
                  {columns.map(({ align, narrow, render, title }) => (
                    <td key={title} className={narrow ? styles.narrow : undefined} style={{ textAlign: align }}>
                      {render(item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pagination
        className={styles.pagination}
        current={page}
        onChange={handlePaging}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZES}
        showSizeChanger
        showTotal={(total, [from, to]) => (total ? `${from}–${to} of ${total}` : 'Nothing here yet')}
        simple={isPhone}
        size="small"
        total={items.length}
      />
    </div>
  );
}
