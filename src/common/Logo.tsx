import React from 'react';
import { useAppInfo } from './AppInfo';

export const Logo = ({ size }: { size: number }) => {
  const { environment } = useAppInfo();
  return <img alt="" height={size} src={environment ? '/favicon-ppe.svg' : '/favicon.svg'} width={size} />;
};
