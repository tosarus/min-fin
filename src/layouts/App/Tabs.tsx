import React from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'wouter';
import { useAppInfo } from '../../common';
import { Selectors } from '../../store';
import { listSystemPages, listViewPages } from '../listViews';
import styles from './App.module.css';
import { useIsCurrentPage } from './useIsCurrentPage';

/** The menu on a phone. */
export const Tabs = () => {
  const fullContent = useSelector(Selectors.profile)?.allowed ?? false;
  const { bankSync } = useAppInfo();
  const isCurrentPage = useIsCurrentPage();

  return (
    <nav aria-label="Pages" className={styles.tabs}>
      {[...listViewPages(fullContent, bankSync), ...listSystemPages(true)].map((page) => {
        const { icon: Icon, link, name } = page;
        return (
          <Link key={link} href={link} aria-current={isCurrentPage(page) ? 'page' : undefined} className={styles.tab}>
            {Icon && <Icon />}
            {name}
          </Link>
        );
      })}
    </nav>
  );
};
