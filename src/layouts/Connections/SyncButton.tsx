import React from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { SyncOutlined } from '@ant-design/icons';
import { useAppInfo, useNow } from '../../common';
import { Actions, Selectors } from '../../store';
import { BANK_SYNC_MINUTES, BankConnection } from '../../types';
import { isSyncDue } from './syncStatus';

interface SyncButtonProps {
  children: React.ReactNode;
  className?: string;
  /** The banks to sync. Those that were synced a short time ago are left out. */
  connections: BankConnection[];
}

export const SyncButton = ({ children, className, connections }: SyncButtonProps) => {
  const dispatch = useDispatch();
  const workbookId = useSelector(Selectors.activeWorkbook)?.id;
  const syncing = useSelector(Selectors.syncingBanks);
  const { bankSync } = useAppInfo();
  const now = useNow();
  const isSyncing = connections.some(({ id }) => syncing.includes(id));
  const due = connections.filter((connection) => isSyncDue(connection, now));

  if (!workbookId || !bankSync) {
    return null;
  }
  return (
    <Button
      className={className}
      disabled={!isSyncing && due.length === 0}
      icon={<SyncOutlined />}
      loading={isSyncing}
      onClick={() => due.forEach(({ id }) => dispatch(Actions.syncBank({ workbookId, id })))}
      title={`A bank can be synced every ${BANK_SYNC_MINUTES} minutes`}>
      {children}
    </Button>
  );
};
