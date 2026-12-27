import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import { ThemeProvider } from './ThemeProvider';
import { AuthProvider } from './auth';
import { AppInfoProvider } from './common';
import './index.css';
import { App } from './layouts';
import { withStore } from './store';

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <AppInfoProvider>
        <AuthProvider>{withStore(<App />)}</AuthProvider>
      </AppInfoProvider>
    </ThemeProvider>
  </React.StrictMode>
);
