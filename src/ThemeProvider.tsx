import React from 'react';
import { ConfigProvider } from 'antd';
import { ThemeProvider as MuiThemeProvider } from '@mui/material';
import { useIsPhone } from './common';
import { muiTheme } from './muiTheme';
import { theme } from './theme';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const isPhone = useIsPhone();
  return (
    // on a phone, fields and buttons are 44px high and use 16px text, so that iPhones don't zoom in
    <ConfigProvider componentSize={isPhone ? 'large' : 'middle'} theme={theme}>
      <MuiThemeProvider theme={muiTheme}>{children}</MuiThemeProvider>
    </ConfigProvider>
  );
};
