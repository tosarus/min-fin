import React, { useContext, useEffect, useState } from 'react';
import { PublicClient } from '../store/clients';
import { AppInfo } from '../types';

const AppInfoContext = React.createContext<Partial<AppInfo>>({});
export const useAppInfo = () => useContext(AppInfoContext);

/** Loads the version, and marks the browser tab of a test environment such as PPE. */
export const AppInfoProvider = ({ children }: { children: React.ReactNode }) => {
  const [info, setInfo] = useState<Partial<AppInfo>>({});

  useEffect(() => {
    new PublicClient().getInfo().then(setInfo).catch(console.error);
  }, []);

  useEffect(() => {
    if (info.environment) {
      document.title = `${info.environment} · Min Fin`;
      const icons = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
      icons.forEach((icon) => (icon.href = '/favicon-ppe.svg'));
    }
  }, [info]);

  return <AppInfoContext.Provider value={info}>{children}</AppInfoContext.Provider>;
};
