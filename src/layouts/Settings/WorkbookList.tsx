import React, { useState } from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { EditableString, RemoveDialog, useDispatchedRender } from '../../common';
import { Actions, Selectors } from '../../store';
import { Workbook } from '../../types';
import { Section } from './Section';
import styles from './Settings.module.css';
import { ShareDialog } from './ShareDialog';

const describeSharing = ({ users }: Workbook) =>
  users.length === 0 ? 'Share' : `Shared with ${users.length === 1 ? users[0].name : `${users.length} people`}`;

export const WorkbookList = () => {
  const profile = useSelector(Selectors.profile);
  const renderWorkbooks = useDispatchedRender(Selectors.workbooks, Actions.listWorkbooks);
  const workbookList = useSelector(Selectors.workbooks);
  const dispatch = useDispatch();
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<Workbook>();
  const [sharedId, setSharedId] = useState<string>();
  const shared = workbookList?.find((workbook) => workbook.id === sharedId);

  const isOwn = (workbook?: Workbook) => workbook?.owner === profile?.email;

  const handleSave = (workbook: Partial<Workbook>) => {
    setAdding(false);
    dispatch(Actions.saveWorkbook(workbook));
  };

  const handleRemove = () => {
    if (removed) {
      dispatch(isOwn(removed) ? Actions.removeWorkbook(removed.id) : Actions.leaveWorkbook(removed.id));
    }
    setRemoved(undefined);
  };

  const add = (
    <Button icon={<PlusOutlined />} onClick={() => setAdding(true)}>
      Add
    </Button>
  );

  const renderName = (workbook: Workbook) =>
    isOwn(workbook) ? (
      <div className={styles.itemName}>
        <EditableString value={workbook.name} name="Name" onChanged={(name) => handleSave({ id: workbook.id, name })} />
      </div>
    ) : (
      <div className={styles.itemName}>
        {workbook.name}
        <div className={styles.note}>Shared by {workbook.owner_name}</div>
      </div>
    );

  return (
    <Section action={add} title="Workbooks">
      {renderWorkbooks((workbooks) => (
        <div className={styles.list}>
          {workbooks.map((workbook) => (
            <div key={workbook.id} className={styles.item}>
              {renderName(workbook)}
              {workbook.id === profile?.active_workbook ? (
                <span className={styles.active}>Active</span>
              ) : (
                <>
                  <Button onClick={() => dispatch(Actions.updateProfile({ active_workbook: workbook.id }))} type="link">
                    Make active
                  </Button>
                  <Button className={styles.atEnd} danger onClick={() => setRemoved(workbook)} type="text">
                    {isOwn(workbook) ? 'Remove' : 'Leave'}
                  </Button>
                </>
              )}
              {isOwn(workbook) && (
                <div className={styles.share}>
                  <Button
                    aria-label={`${workbook.name}: ${describeSharing(workbook)}`}
                    icon={<TeamOutlined />}
                    onClick={() => setSharedId(workbook.id)}
                    size="small"
                    type="link">
                    {describeSharing(workbook)}
                  </Button>
                </div>
              )}
            </div>
          ))}
          {adding && (
            <div className={styles.item}>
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
      {shared && <ShareDialog onClose={() => setSharedId(undefined)} workbook={shared} />}
      <RemoveDialog
        actionText={isOwn(removed) ? undefined : 'Leave'}
        onCancel={() => setRemoved(undefined)}
        onRemove={handleRemove}
        open={!!removed}
        title={`${isOwn(removed) ? 'Remove' : 'Leave'} "${removed?.name}"?`}>
        {isOwn(removed)
          ? `All its accounts, transactions and budgets will be deleted${removed?.users.length ? ', also for the people it is shared with' : ''}. This can't be undone.`
          : `Nothing in it is deleted, but you can only open it again when ${removed?.owner_name} shares it again.`}
      </RemoveDialog>
    </Section>
  );
};
