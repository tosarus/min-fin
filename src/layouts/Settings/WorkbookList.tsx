import React, { useState } from 'react';
import { Button, Modal } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { PlusOutlined } from '@ant-design/icons';
import { EditableString, useDispatchedRender } from '../../common';
import { Actions, Selectors } from '../../store';
import { Workbook } from '../../types';
import { Section } from './Section';
import styles from './Settings.module.css';

export const WorkbookList = () => {
  const profile = useSelector(Selectors.profile);
  const renderWorkbooks = useDispatchedRender(Selectors.workbooks, Actions.listWorkbooks);
  const dispatch = useDispatch();
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<Workbook>();

  const handleSave = (workbook: Partial<Workbook>) => {
    setAdding(false);
    dispatch(Actions.saveWorkbook(workbook));
  };

  const handleRemove = () => {
    if (removed) {
      dispatch(Actions.removeWorkbook(removed.id));
    }
    setRemoved(undefined);
  };

  const add = (
    <Button icon={<PlusOutlined />} onClick={() => setAdding(true)}>
      Add
    </Button>
  );

  return (
    <Section action={add} title="Workbooks">
      {renderWorkbooks((workbooks) => (
        <div className={styles.list}>
          {workbooks.map((workbook) => (
            <div key={workbook.id} className={styles.workbook}>
              <EditableString
                value={workbook.name}
                name="Name"
                onChanged={(name) => handleSave({ id: workbook.id, name })}
              />
              {workbook.id === profile?.active_workbook ? (
                <span className={styles.active}>Active</span>
              ) : (
                <>
                  <Button onClick={() => dispatch(Actions.updateProfile({ active_workbook: workbook.id }))} type="link">
                    Make active
                  </Button>
                  <Button danger onClick={() => setRemoved(workbook)} type="text">
                    Remove
                  </Button>
                </>
              )}
            </div>
          ))}
          {adding && (
            <div className={styles.workbook}>
              <EditableString
                value=""
                name="New workbook name"
                editing
                onChanged={(name) => handleSave({ name })}
                onCancel={() => setAdding(false)}
              />
            </div>
          )}
        </div>
      ))}
      <Modal
        cancelButtonProps={{ autoFocus: true }}
        closable={false}
        okButtonProps={{ danger: true }}
        okText="Remove"
        onCancel={() => setRemoved(undefined)}
        onOk={handleRemove}
        open={!!removed}
        title={`Remove "${removed?.name}"?`}
        width={440}>
        All its accounts, transactions and budgets will be deleted. This can&apos;t be undone.
      </Modal>
    </Section>
  );
};
