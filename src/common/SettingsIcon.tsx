import React from 'react';
import { Badge } from 'antd';
import { useSelector } from 'react-redux';
import { SettingOutlined } from '@ant-design/icons';
import { Selectors } from '../store';
import styles from './SettingsIcon.module.css';

/** Shows an admin how many new users wait for approval. */
export const SettingsIcon = () => {
  const count = useSelector(Selectors.requestedUsers).length;
  return (
    <Badge
      className={styles.badge}
      count={count}
      offset={[-2, -2]}
      size="small"
      title={count ? `${count} waiting for approval` : undefined}>
      <SettingOutlined />
    </Badge>
  );
};
