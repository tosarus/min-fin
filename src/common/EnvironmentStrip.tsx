import React from 'react';
import { useAppInfo } from './AppInfo';
import styles from './EnvironmentStrip.module.css';

/** Marks a test environment such as PPE. The name is in the strip on phones only, elsewhere it's in the header. */
export const EnvironmentStrip = () => {
  const { environment } = useAppInfo();
  return environment ? <div className={styles.strip}>{environment}</div> : null;
};
