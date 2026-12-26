import React from 'react';
import { useSelector } from 'react-redux';
import { Route, Switch } from 'wouter';
import { useAuth } from '../../auth';
import { Error } from '../../common';
import { Selectors } from '../../store';
import { listRoutedPages } from '../listViews';
import styles from './App.module.css';

export const RoutedContent = () => {
  const { isAuthenticated, error } = useAuth();
  const profile = useSelector(Selectors.profile);
  const fullContent = profile?.allowed ?? false;
  const routedPages = listRoutedPages(isAuthenticated, fullContent);

  return (
    <main className={styles.main}>
      {error && <Error error={error} />}
      <Switch>
        {routedPages.map(({ link, route, component: Page }, i) => (
          <Route path={route ?? link} key={i}>
            <Page />
          </Route>
        ))}
      </Switch>
    </main>
  );
};
