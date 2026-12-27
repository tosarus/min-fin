import React from 'react';
import { Button, Flex } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { DownloadButton, OpenFileButton } from '../../common';
import { Actions, Selectors } from '../../store';
import { ImportTransaction } from '../../types';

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
      const raw = JSON.parse(result) as ImportTransaction[];
      dispatch(Actions.importTransactions({ workbookId: workbook.id, raw }));
    }
  };

  const handleExport = () => {
    if (workbook) {
      dispatch(Actions.exportTransactions(workbook.id));
    }
  };

  return (
    <Flex align="flex-start" gap={12} style={{ padding: '0 16px' }} vertical>
      <div>Active Workbook: {workbook?.name ?? 'none'}</div>
      <Button onClick={handleUpdateCashFlows}>Update Cash Flows</Button>
      <OpenFileButton accept=".csv" onFile={handleCsv}>
        Import Transactions from Mint CSV
      </OpenFileButton>
      <OpenFileButton accept=".json" onText={handleJson}>
        Import Transactions
      </OpenFileButton>
      <DownloadButton
        onClick={handleExport}
        target={Selectors.exportedTransactions}
        onDownloaded={() => dispatch(Actions.clearExportedTransactions())}
        filename="transactions.json">
        Export Transactions
      </DownloadButton>
    </Flex>
  );
};
