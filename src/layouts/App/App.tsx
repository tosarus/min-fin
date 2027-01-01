import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRoute } from 'wouter';
import { useAuth } from '../../auth';
import { EnvironmentStrip, Footer, LoadingBar, ReportSnackbar, useIsPhone, useIsWide, useToggle } from '../../common';
import { Selectors } from '../../store';
import { Routes } from '../listViews';
import styles from './App.module.css';
import { Header } from './Header';
import { Navigation } from './Navigation';
import { RoutedContent } from './RoutedContent';
import { StuckBankDialog } from './StuckBankDialog';
import { Tabs } from './Tabs';
import { useRefreshOnReturn } from './useRefreshOnReturn';

export const App = () => {
  const { isAuthenticated, isReady } = useAuth();
  const fullContent = useSelector(Selectors.profile)?.allowed ?? false;
  const isPhone = useIsPhone();
  // it has no menu, because it's left with a full page load
  const [isSignInPage] = useRoute(Routes.ConnectionSignIn);
  const hasMenu = !(isSignInPage && fullContent);
  const isWide = useIsWide();
  const [expanded, toggleExpanded] = useToggle(isWide);

  useRefreshOnReturn();
  useEffect(() => toggleExpanded(isWide), [isWide, toggleExpanded]);

  return (
    <div className={styles.app}>
      <LoadingBar />
      <ReportSnackbar />
      <StuckBankDialog />
      <EnvironmentStrip />
      {!isPhone && hasMenu && <Header expanded={expanded || !fullContent} title="Min Fin" />}
      <div className={styles.body}>
        {!isPhone && hasMenu && fullContent && <Navigation expanded={expanded} toggleExpanded={toggleExpanded} />}
        <div className={styles.content}>
          {isReady && <RoutedContent />}
          {!(isPhone && isAuthenticated) && <Footer />}
        </div>
      </div>
      {isPhone && hasMenu && isAuthenticated && <Tabs />}
    </div>
  );
};
