import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './auth';
import { App } from './layouts';
import { withStore } from './store';

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <AuthProvider>{withStore(<App />)}</AuthProvider>
  </React.StrictMode>
);
