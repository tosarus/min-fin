import React from 'react';
import { Button } from 'antd';
import { Link } from 'wouter';
import { useAuth } from '../../auth';
import { Logo, LogoutButton, useAppInfo, UserAvatar } from '../../common';
import { listSystemPages } from '../listViews';
import styles from './App.module.css';
import { useIsCurrentPage } from './useIsCurrentPage';

interface HeaderProps {
  expanded: boolean;
  title: string;
}

export const Header = ({ expanded, title }: HeaderProps) => {
  const { isAuthenticated } = useAuth();
  const { environment } = useAppInfo();
  const isCurrentPage = useIsCurrentPage();

  return (
    <header className={styles.header}>
      <Link href="/" className={`${styles.brand} ${expanded ? styles.brandExpanded : ''}`}>
        <Logo size={28} />
        {title}
        {environment && <span className={styles.environment}>{environment}</span>}
      </Link>
      {listSystemPages(isAuthenticated).map((page) => {
        const { icon: Icon, link, name } = page;
        const isCurrent = isCurrentPage(page);
        return (
          <Link key={link} href={link} asChild>
            <Button
              aria-current={isCurrent ? 'page' : undefined}
              className={styles.action}
              color={isCurrent ? 'primary' : 'default'}
              icon={Icon && <Icon />}
              size="large"
              variant={isCurrent ? 'filled' : 'text'}>
              {name}
            </Button>
          </Link>
        );
      })}
      {isAuthenticated && (
        <>
          <LogoutButton className={styles.action} size="large" type="text" />
          <UserAvatar size={36} />
        </>
      )}
    </header>
  );
};
