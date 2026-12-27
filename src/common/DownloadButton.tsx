import React from 'react';
import { Button } from 'antd';
import { DownloadTargetProps, DownloadTarget } from './DownloadTarget';

interface DownloadButtonProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  onClick: () => void;
}

export function DownloadButton<Store, State>({
  children,
  icon,
  onClick,
  ...target
}: DownloadButtonProps & DownloadTargetProps<Store, State>) {
  return (
    <>
      <Button icon={icon} onClick={onClick}>
        {children}
      </Button>
      <DownloadTarget {...target} />
    </>
  );
}
