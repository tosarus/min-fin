import React, { useEffect, useState } from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useRoute } from 'wouter';
import { PlusOutlined } from '@ant-design/icons';
import { RemoveDialog, Title, useAppInfo, useIsPhone } from '../../common';
import { Actions, Selectors } from '../../store';
import { BankConnection } from '../../types';
import page from '../Page.module.css';
import { Links, Routes } from '../listViews';
import { ChooseAccounts } from './ChooseAccounts';
import { ConnectionCard } from './ConnectionCard';
import styles from './Connections.module.css';
import { SyncButton } from './SyncButton';
import { hasSyncedAccounts } from './syncStatus';

export const Connections = () => {
  const profile = useSelector(Selectors.profile);
  const workbook = useSelector(Selectors.activeWorkbook);
  const connections = useSelector(Selectors.currentConnections);
  const dispatch = useDispatch();
  const isPhone = useIsPhone();
  const { bankSync } = useAppInfo();
  const [, params] = useRoute(Routes.ConnectionsView);
  const [, setLocation] = useLocation();
  // the sign-in page opens the address of a connection, to go on with its accounts
  const [chosenId, setChosenId] = useState(params?.id);
  const [removed, setRemoved] = useState<BankConnection>();
  const workbookId = workbook?.id;
  const isOwner = workbook?.owner === profile?.email;
  const synced = connections?.filter(hasSyncedAccounts) ?? [];
  const chosen = connections?.find(({ id }) => id === chosenId);

  useEffect(() => {
    if (params?.id) {
      setLocation(Links.connections(), { replace: true });
    }
  }, [params?.id, setLocation]);

  useEffect(() => {
    if (workbookId) {
      dispatch(Actions.loadConnections(workbookId));
    }
  }, [dispatch, workbookId]);

  const handleDisconnect = () => {
    if (workbookId && removed) {
      dispatch(Actions.disconnectBank({ workbookId, id: removed.id }));
    }
    setRemoved(undefined);
  };

  const renderContent = () => {
    if (!workbookId || !connections) {
      return null;
    }
    if (connections.length === 0) {
      return (
        <section className={`${page.card} ${styles.empty}`}>
          {bankSync === false
            ? "Bank sync isn't set up on this server."
            : 'No bank is connected. A connected bank shows its own transactions and balance next to yours, to find what was forgotten or entered twice. It never changes your transactions.'}
        </section>
      );
    }
    return connections.map((connection) => (
      <ConnectionCard
        key={connection.id}
        connection={connection}
        editable={isOwner}
        onChoose={() => setChosenId(connection.id)}
        onDisconnect={() => setRemoved(connection)}
        onLoad={() => dispatch(Actions.loadBankAccounts({ workbookId, id: connection.id }))}
      />
    ));
  };

  return (
    <div className={isPhone ? page.screen : `${page.page} ${styles.scroll}`}>
      <div className={styles.connections}>
        <Title style={{ flexWrap: 'wrap' }}>
          Connections
          <div className={styles.actions}>
            {synced.length > 0 && <SyncButton connections={synced}>Sync all</SyncButton>}
            {isOwner && bankSync && connections && (
              // a full page load, because the page has other security rules
              <Button href={Links.connectionSignIn()} icon={<PlusOutlined />} type="primary">
                Connect a bank
              </Button>
            )}
          </div>
        </Title>
        {workbook && !isOwner && (
          <p className={styles.note}>Only {workbook.owner_name}, who owns this workbook, can change the connections.</p>
        )}
        {renderContent()}
      </div>
      {/* without a list of accounts, the card offers to load it, and the dialog opens after that */}
      {workbookId && isOwner && !!chosen?.accounts.length && (
        <ChooseAccounts
          key={chosen.id}
          connection={chosen}
          others={connections!.filter((connection) => connection !== chosen)}
          onClose={() => setChosenId(undefined)}
          onSubmit={(choices) => {
            dispatch(Actions.chooseBankAccounts({ workbookId, id: chosen.id, choices }));
            setChosenId(undefined);
          }}
        />
      )}
      <RemoveDialog
        actionText="Disconnect"
        onCancel={() => setRemoved(undefined)}
        onRemove={handleDisconnect}
        open={!!removed}
        title={`Disconnect ${removed?.institution_name}?`}>
        Your transactions stay as they are. Connecting this bank again takes another one of the few connections that Plaid
        allows.
      </RemoveDialog>
    </div>
  );
};
