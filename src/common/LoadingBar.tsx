import React from 'react';
import { useSelector } from 'react-redux';
import { useAuth } from '../auth';
import { Selectors } from '../store';
import styles from './LoadingBar.module.css';

/** A thin bar at the top of the page. The page can't be clicked meanwhile, so nothing is sent twice. */
export const LoadingBar = () => {
  const { isReady } = useAuth();
  const ajax = useSelector(Selectors.ajaxState);

  if (isReady && ajax.count === 0) {
    return null;
  }

  return (
    <>
      <div className={styles.blocker} />
      <div className={styles.bar} role="progressbar" aria-label={ajax.messages.join(', ') || 'Loading'} />
    </>
  );
};
