import React, { useState } from 'react';
import { Button, Switch } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { EditableString, RemoveDialog } from '../../common';
import { Actions, Selectors } from '../../store';
import { UserInfo } from '../../types';
import { InvitationField } from './InvitationField';
import styles from './Settings.module.css';

interface UserListProps {
  /** Shows a field for the email of a new user. */
  inviting: boolean;
  userList: UserInfo[];
  onInviteEnd: () => void;
}

function cmpUsers(a: UserInfo, b: UserInfo) {
  return a.email < b.email ? -1 : a.email > b.email ? 1 : 0;
}

export const UserList = ({ inviting, userList, onInviteEnd }: UserListProps) => {
  const profile = useSelector(Selectors.profile);
  const dispatch = useDispatch();
  const [removed, setRemoved] = useState<UserInfo>();

  const handleRemove = () => {
    if (removed) {
      dispatch(Actions.removeUser(removed.email));
    }
    setRemoved(undefined);
  };

  const update = (user: UserInfo, changes: Partial<UserInfo>) => {
    dispatch(Actions.updateUser({ email: user.email, ...changes }));
  };

  // nobody can take away their own rights, because they couldn't give them back
  const canChange = (user: UserInfo) => !!profile?.is_admin && user.email !== profile.email && !user.is_fixed_admin;
  const canRename = (user: UserInfo) => user.email === profile?.email || canChange(user);

  return (
    <div className={styles.list}>
      <div className={`${styles.user} ${styles.columns}`}>
        <span>Name</span>
        <span>Email</span>
        <span>Admin</span>
        <span>Allowed</span>
      </div>
      {[...userList].sort(cmpUsers).map((user) => (
        <div key={user.email} className={styles.user}>
          <div className={styles.name}>
            {canRename(user) ? (
              <EditableString value={user.name} name="Name" onChanged={(name) => update(user, { name })} />
            ) : (
              user.name
            )}
          </div>
          <div className={styles.email}>{user.email}</div>
          <label className={styles.admin}>
            <span>Admin</span>
            <Switch
              aria-label={`${user.name} is an admin`}
              checked={user.is_admin}
              disabled={!canChange(user)}
              onChange={(is_admin) => update(user, { is_admin })}
            />
          </label>
          <label className={styles.allowed}>
            <span>Allowed</span>
            <Switch
              aria-label={`${user.name} is allowed`}
              checked={user.allowed}
              disabled={!canChange(user)}
              onChange={(allowed) => update(user, { allowed })}
            />
          </label>
          {canChange(user) && (
            <Button className={styles.removeUser} danger onClick={() => setRemoved(user)} type="text">
              Remove
            </Button>
          )}
        </div>
      ))}
      {inviting && <InvitationField onClose={onInviteEnd} userList={userList} />}
      <RemoveDialog
        onCancel={() => setRemoved(undefined)}
        onRemove={handleRemove}
        open={!!removed}
        title={`Remove ${removed?.name}?`}>
        All their workbooks with accounts, transactions and budgets will be deleted. This can&apos;t be undone. To keep the
        data, switch off &quot;Allowed&quot; instead.
      </RemoveDialog>
    </div>
  );
};
