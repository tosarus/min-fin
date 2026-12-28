import React from 'react';
import { Typography } from 'antd';
import { useSelector } from 'react-redux';
import { Selectors } from '../store';
import { MessageCard } from './MessageCard';

export const NewUserWarning = () => {
  const profile = useSelector(Selectors.profile);
  return (
    <MessageCard title={<span style={{ textTransform: 'capitalize' }}>Welcome, {profile?.name ?? 'new user'}!</span>}>
      <Typography.Text type="secondary">An admin has to approve your access first.</Typography.Text>
    </MessageCard>
  );
};
