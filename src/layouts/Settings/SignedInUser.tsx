import React from 'react';
import { Flex, Typography } from 'antd';
import { useSelector } from 'react-redux';
import { LogoutButton, UserAvatar } from '../../common';
import { Selectors } from '../../store';
import page from '../Page.module.css';
import styles from './Settings.module.css';

/** Phones have no header, so the picture and Logout are here. */
export const SignedInUser = () => {
  const profile = useSelector(Selectors.profile);
  return (
    <Flex className={`${page.card} ${styles.section}`} vertical gap={16}>
      <Flex align="center" gap={12}>
        <UserAvatar size={44} />
        <Flex vertical style={{ minWidth: 0 }}>
          <Typography.Text ellipsis strong>
            {profile?.name}
          </Typography.Text>
          <Typography.Text ellipsis type="secondary">
            {profile?.email}
          </Typography.Text>
        </Flex>
      </Flex>
      <LogoutButton block size="large" />
    </Flex>
  );
};
