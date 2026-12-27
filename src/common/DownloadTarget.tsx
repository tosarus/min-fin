import React, { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';

export interface DownloadTargetProps<Store, State> {
  target: (store: Store) => State;
  filename?: string;
  // has to clear the target, otherwise it's downloaded again when the page is reopened
  onDownloaded: () => void;
}

export function DownloadTarget<Store, State>({
  target,
  filename = 'download.json',
  onDownloaded,
}: DownloadTargetProps<Store, State>) {
  const ref = useRef<HTMLAnchorElement>(null);
  const json = useSelector(target);

  useEffect(() => {
    if (ref.current && json) {
      const link = URL.createObjectURL(new Blob([JSON.stringify(json)]));
      ref.current.href = link;
      ref.current.click();
      URL.revokeObjectURL(link);
      onDownloaded();
    }
  }, [json, onDownloaded]);

  return <a download={filename} hidden ref={ref} />;
}
