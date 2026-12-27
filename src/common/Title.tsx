import React from 'react';
import styles from './Title.module.css';

interface TitleProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export const Title = ({ children, style }: TitleProps) => (
  <h2 className={styles.title} style={style}>
    {children}
  </h2>
);
