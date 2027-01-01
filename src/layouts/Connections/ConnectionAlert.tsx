import React from 'react';
import { Alert, Button } from 'antd';
import { useSelector } from 'react-redux';
import { Link } from 'wouter';
import { Selectors } from '../../store';
import { BankConnection } from '../../types';
import { Links } from '../listViews';
import { describeError } from './syncStatus';

interface ConnectionAlertProps {
  className?: string;
  connection: BankConnection;
  /** Opens the accounts of the connection. Without it, there's a link to the Connections page. */
  onChoose?: () => void;
}

/** Tells what is wrong with a connection, and lets the owner of the workbook correct it. */
export const ConnectionAlert = ({ className, connection, onChoose }: ConnectionAlertProps) => {
  const profile = useSelector(Selectors.profile);
  const workbook = useSelector(Selectors.activeWorkbook);
  const info = describeError(connection);
  if (!info) {
    return null;
  }
  const { action, text } = info;

  const renderAction = () => {
    if (workbook?.owner !== profile?.email) {
      return undefined;
    }
    if (action === 'signIn') {
      // a full page load, because the page has other security rules
      return <Button href={Links.connectionSignIn(connection.id)}>Sign in</Button>;
    }
    if (action === 'changeAccounts' && !onChoose) {
      return (
        <Link href={Links.connection(connection.id)} asChild>
          <Button>Change accounts</Button>
        </Link>
      );
    }
    return undefined;
  };

  return <Alert action={renderAction()} className={className} showIcon title={text} type="warning" />;
};
