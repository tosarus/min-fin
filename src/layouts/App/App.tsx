import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useAuth } from '../../auth';
import { EnvironmentStrip, Footer, LoadingBar, ReportSnackbar, useIsPhone, useIsWide, useToggle } from '../../common';
import { Selectors } from '../../store';
import styles from './App.module.css';
import { Header } from './Header';
import { Navigation } from './Navigation';
import { RoutedContent } from './RoutedContent';
import { Tabs } from './Tabs';
import { useRefreshOnReturn } from './useRefreshOnReturn';

export const App = () => {
  const { isAuthenticated, isReady } = useAuth();
  const fullContent = useSelector(Selectors.profile)?.allowed ?? false;
  const isPhone = useIsPhone();
  const isWide = useIsWide();
  const [expanded, toggleExpanded] = useToggle(isWide);

  useRefreshOnReturn();
  useEffect(() => toggleExpanded(isWide), [isWide, toggleExpanded]);

  return (
    <div className={styles.app}>
      <LoadingBar />
      <ReportSnackbar />
      <EnvironmentStrip />
      {!isPhone && <Header expanded={expanded || !fullContent} title="Min Fin" />}
      <div className={styles.body}>
        {!isPhone && fullContent && <Navigation expanded={expanded} toggleExpanded={toggleExpanded} />}
        <div className={styles.content}>
          {isReady && <RoutedContent />}
          {!(isPhone && isAuthenticated) && <Footer />}
        </div>
      </div>
      {isPhone && isAuthenticated && <Tabs />}
    </div>
  );
};
