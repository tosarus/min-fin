import React from 'react';
import { ConfigProvider } from 'antd';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import { ThemeProvider } from '@mui/material';
import { AuthProvider } from './auth';
import { AppInfoProvider } from './common';
import './index.css';
import { App } from './layouts';
import { muiTheme } from './muiTheme';
import { withStore } from './store';
import { theme } from './theme';

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <ConfigProvider theme={theme}>
      <ThemeProvider theme={muiTheme}>
        <AppInfoProvider>
          <AuthProvider>{withStore(<App />)}</AuthProvider>
        </AppInfoProvider>
      </ThemeProvider>
    </ConfigProvider>
  </React.StrictMode>
);
