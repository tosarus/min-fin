import React from 'react';
import { Typography } from 'antd';
import { LoginButton } from '../common';
import { MessageCard } from './MessageCard';

export const WelcomeScreen = () => (
  <MessageCard title="Welcome to Min Fin!">
    <Typography.Text type="secondary">Sign in to see your accounts and budgets.</Typography.Text>
    <LoginButton size="large" />
  </MessageCard>
);
