import React from 'react';
import { useAppInfo } from './AppInfo';
import styles from './Footer.module.css';

export const Footer = () => {
  const { branch, commit, commitUrl } = useAppInfo();
  return (
    <footer className={styles.footer}>
      {`© ${new Date().getFullYear()} `}
      <a href="https://aristos.dev/">Aristos</a>
      {` · v${__APP_VERSION__}`}
      {commit && ' · '}
      {commitUrl ? (
        <a href={commitUrl} target="_blank" rel="noopener noreferrer">
          {commit}
        </a>
      ) : (
        commit
      )}
      {branch && ` · ${branch}`}
    </footer>
  );
};
