import React from 'react';
import { Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import styles from './FloatingButton.module.css';

interface FloatingButtonProps {
  children: React.ReactNode;
  onClick: () => void;
}

/** The main button of a page on a phone. It stays above the tabs while the page scrolls. */
export const FloatingButton = ({ children, onClick }: FloatingButtonProps) => (
  <Button className={styles.button} icon={<PlusOutlined />} onClick={onClick} shape="round" type="primary">
    {children}
  </Button>
);
