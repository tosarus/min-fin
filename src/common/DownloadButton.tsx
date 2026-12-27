import React from 'react';
import { Button } from 'antd';
import { DownloadTargetProps, DownloadTarget } from './DownloadTarget';

interface DownloadButtonProps {
  children: React.ReactNode;
  onClick: () => void;
}

export function DownloadButton<Store, State>({
  children,
  onClick,
  ...target
}: DownloadButtonProps & DownloadTargetProps<Store, State>) {
  return (
    <>
      <Button onClick={onClick}>{children}</Button>
      <DownloadTarget {...target} />
    </>
  );
}
