import React from 'react';
import styles from './Field.module.css';

interface FieldProps {
  children: React.ReactNode;
  /** The id of the input inside. */
  id: string;
  label: string;
  /** Takes the whole width of the dialog. */
  wide?: boolean;
}

/** A field of a dialog with the label above it. */
export const Field = ({ children, id, label, wide }: FieldProps) => (
  <div className={`${styles.field} ${wide ? styles.wide : ''}`}>
    <label className={styles.label} htmlFor={id}>
      {label}
    </label>
    {children}
  </div>
);
