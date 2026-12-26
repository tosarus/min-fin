import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './auth';
import { AppInfoProvider } from './common';
import { App } from './layouts';
import { withStore } from './store';

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <AppInfoProvider>
      <AuthProvider>{withStore(<App />)}</AuthProvider>
    </AppInfoProvider>
  </React.StrictMode>
);
