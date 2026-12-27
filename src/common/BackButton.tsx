import React from 'react';
import { Button } from 'antd';
import { useLocation } from 'wouter';
import { LeftOutlined } from '@ant-design/icons';
import { isOpenedInApp } from './FlexLink';

/** Returns to the previous page, or to `href` when the app was opened on this page. */
export const BackButton = ({ href }: { href: string }) => {
  const [, setLocation] = useLocation();
  const handleBack = () => {
    if (isOpenedInApp()) {
      window.history.back();
    } else {
      setLocation(href, { replace: true });
    }
  };

  return (
    <Button
      aria-label="Back"
      icon={<LeftOutlined style={{ fontSize: 18 }} />}
      onClick={handleBack}
      style={{ flex: 'none', marginInline: '-14px -6px' }}
      type="link"
    />
  );
};
