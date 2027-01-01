import React from 'react';
import { Button, Menu } from 'antd';
import { Link } from 'wouter';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useAppInfo } from '../../common';
import { listViewPages } from '../listViews';
import styles from './App.module.css';
import { useIsCurrentPage } from './useIsCurrentPage';

interface NavigationProps {
  expanded: boolean;
  toggleExpanded: () => void;
}

export const Navigation = ({ expanded, toggleExpanded }: NavigationProps) => {
  const isCurrentPage = useIsCurrentPage();
  const pages = listViewPages(true, useAppInfo().bankSync);

  return (
    <nav aria-label="Pages" className={`${styles.navigation} ${expanded ? styles.navigationExpanded : ''}`}>
      <Menu
        className={styles.menu}
        inlineCollapsed={!expanded}
        items={pages.map(({ icon: Icon, link, name }) => ({
          key: link,
          icon: Icon && <Icon />,
          label: <Link href={link}>{name}</Link>,
          title: name,
        }))}
        mode="inline"
        selectedKeys={pages.filter(isCurrentPage).map(({ link }) => link)}
      />
      <Button
        aria-label={expanded ? 'Collapse menu' : 'Expand menu'}
        className={styles.collapse}
        icon={expanded ? <LeftOutlined /> : <RightOutlined />}
        onClick={() => toggleExpanded()}
        type="text"
      />
    </nav>
  );
};
