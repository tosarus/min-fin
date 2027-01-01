import React, { useEffect, useRef, useState } from 'react';
import { Button, Pagination } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import styles from './DataTable.module.css';
import { FloatingButton } from './FloatingButton';
import { SearchField } from './SearchField';
import { getCurrentPage, getPageItems, PAGE_SIZES, Paging } from './paging';
import { useIsNarrow } from './useIsNarrow';
import { useIsPhone } from './useMediaQuery';

/** With so many rows, the table is higher than the minimum in the styles. */
const MIN_ROWS = 5;

/** The columns don't fit below this width. */
const MIN_TABLE_WIDTH = 560;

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
  onAdd: () => void;
  onEdit: (item: T) => void;
  /** One item when there's no room for columns, as on a phone. The table is a list then. */
  renderCard: (item: T) => React.ReactNode;
  /** The items are the found ones. */
  search: { value: string; onChange: (value: string) => void };
  title: string;
}

export function DataTable<T>(props: DataTableProps<T>) {
  const { columns, isMuted, items, onAdd, onEdit, renderCard, search, title } = props;
  const searched = search.value.trim();
  const listId = `${props.listId} ${searched}`;
  const isPhone = useIsPhone();
  const card = useRef<HTMLElement>(null);
  const isNarrow = useIsNarrow(card, MIN_TABLE_WIDTH);
  const isList = isPhone || isNarrow;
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
    if (isPhone) {
      // the whole page scrolls there, not only the rows
      card.current?.scrollIntoView();
    }
  };

  const rowClass = (item: T) => `${styles.row} ${isMuted(item) ? styles.muted : ''}`;

  const searchField = <SearchField label={`Search ${title.toLowerCase()}`} {...search} />;

  return (
    <section className={`${styles.card} ${pageItems.length >= MIN_ROWS ? styles.readable : ''}`} ref={card}>
      {isPhone ? (
        <>
          <FloatingButton onClick={onAdd}>Add</FloatingButton>
          {searchField}
        </>
      ) : (
        <div className={styles.header}>
          <h2>{title}</h2>
          {searchField}
          <Button icon={<PlusOutlined />} onClick={onAdd} type="primary">
            Add
          </Button>
        </div>
      )}
      <div className={styles.scroller} ref={scroller}>
        {isList ? (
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
                <tr
                  key={i}
                  className={rowClass(item)}
                  data-row={i}
                  onClick={() => onEdit(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onEdit(item);
                    }
                  }}
                  tabIndex={0}>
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
        showTotal={(total, [from, to]) =>
          total ? `${from}–${to} of ${total}` : searched ? 'Nothing found' : 'Nothing here yet'
        }
        simple={isList}
        size={isPhone ? 'large' : 'small'}
        total={items.length}
      />
    </section>
  );
}
