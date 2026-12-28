import React from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { DownloadOutlined, SyncOutlined, UploadOutlined } from '@ant-design/icons';
import { DownloadButton, OpenFileButton } from '../../common';
import { Actions, Selectors } from '../../store';
import { ExportedWorkbook, MAX_IMPORT_SIZE } from '../../types';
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

  const handleJson = (result?: string) => {
    if (workbook && result) {
      let file: ExportedWorkbook;
      try {
        file = JSON.parse(result);
      } catch {
        dispatch(Actions.reportError("Importing transactions: the file isn't valid JSON"));
        return;
      }
      dispatch(Actions.importTransactions({ workbookId: workbook.id, file }));
    }
  };

  const handleTooLarge = () => {
    dispatch(Actions.reportError(`Importing transactions: the file is over ${MAX_IMPORT_SIZE / 1024 / 1024} MB`));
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
        <OpenFileButton
          accept=".json"
          icon={<UploadOutlined />}
          maxSize={MAX_IMPORT_SIZE}
          onText={handleJson}
          onTooLarge={handleTooLarge}>
          Import transactions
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
