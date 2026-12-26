import React from 'react';
import { Card, Typography } from 'antd';
import { Logo } from '../common';
import styles from './MessageCard.module.css';

interface MessageCardProps {
  children: React.ReactNode;
  title: React.ReactNode;
}

/** A page with only a short message, such as the welcome page. */
export const MessageCard = ({ children, title }: MessageCardProps) => (
  <Card className={styles.card} classNames={{ body: styles.body }}>
    <Logo size={56} />
    <Typography.Title level={2} className={styles.title}>
      {title}
    </Typography.Title>
    {children}
  </Card>
);
