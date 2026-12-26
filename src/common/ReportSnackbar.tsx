import React from 'react';
import { Alert } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { Actions, Selectors } from '../store';
import styles from './ReportSnackbar.module.css';

export const ReportSnackbar = () => {
  const reports = useSelector(Selectors.reports);
  const dispatch = useDispatch();

  return (
    <div className={styles.reports}>
      {reports.map(({ id, text, type }) => (
        <Alert
          key={id}
          className={styles.report}
          closable={{ onClose: () => dispatch(Actions.reportRemove(id)) }}
          showIcon
          title={text}
          type={type}
        />
      ))}
    </div>
  );
};
