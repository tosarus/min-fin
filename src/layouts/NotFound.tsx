import React from 'react';
import { Button, Typography } from 'antd';
import { Link, useLocation } from 'wouter';
import { MessageCard } from './MessageCard';

export const NotFound = () => {
  const [location] = useLocation();
  return (
    <MessageCard title="Page not found">
      <Typography.Text type="secondary">There is nothing at {location}</Typography.Text>
      <Link href="/" asChild>
        <Button type="primary">Go to the start page</Button>
      </Link>
    </MessageCard>
  );
};
