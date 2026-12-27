import React from 'react';
import page from '../Page.module.css';
import styles from './Settings.module.css';

interface SectionProps {
  action?: React.ReactNode;
  children: React.ReactNode;
  title: string;
}

export const Section = ({ action, children, title }: SectionProps) => (
  <section className={`${page.card} ${styles.section}`}>
    <div className={styles.header}>
      <h2>{title}</h2>
      {action}
    </div>
    {children}
  </section>
);
