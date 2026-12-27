import React from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { DownloadOutlined, SyncOutlined, UploadOutlined } from '@ant-design/icons';
import { DownloadButton, OpenFileButton } from '../../common';
import { Actions, Selectors } from '../../store';
import { ImportTransaction } from '../../types';
import { Section } from './Section';
import styles from './Settings.module.css';

export const TransactionManager = () => {
  const workbook = useSelector(Selectors.activeWorkbook);
  const dispatch = useDispatch();

  const handleUpdateCashFlows = () => {
    if (workbook) {
      dispatch(Actions.updateCashFlows(workbook.id));
    }
  };

  const handleCsv = (file: File) => {
    if (workbook) {
      dispatch(Actions.importTransactionsCsv({ workbookId: workbook.id, file }));
    }
  };

  const handleJson = (result?: string) => {
    if (workbook && result) {
      let raw: ImportTransaction[];
      try {
        raw = JSON.parse(result);
      } catch {
        dispatch(Actions.reportError("Importing transactions: the file isn't valid JSON"));
        return;
      }
      dispatch(Actions.importTransactions({ workbookId: workbook.id, raw }));
    }
  };

  const handleExport = () => {
    if (workbook) {
      dispatch(Actions.exportTransactions(workbook.id));
    }
  };

  return (
    <Section title="Transactions">
      <div>Active workbook: {workbook?.name ?? 'none'}</div>
      <div className={styles.buttons}>
        <Button icon={<SyncOutlined />} onClick={handleUpdateCashFlows}>
          Update cash flows
        </Button>
        <OpenFileButton accept=".json" icon={<UploadOutlined />} onText={handleJson}>
          Import transactions
        </OpenFileButton>
        <OpenFileButton accept=".csv" icon={<UploadOutlined />} onFile={handleCsv}>
          Import from Mint CSV
        </OpenFileButton>
        <DownloadButton
          icon={<DownloadOutlined />}
          onClick={handleExport}
          target={Selectors.exportedTransactions}
          onDownloaded={() => dispatch(Actions.clearExportedTransactions())}
          filename="transactions.json">
          Export transactions
        </DownloadButton>
      </div>
    </Section>
  );
};
