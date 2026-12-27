import React from 'react';
import { Switch } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { EditableString } from '../../common';
import { Actions, Selectors } from '../../store';
import { UserInfo } from '../../types';
import styles from './Settings.module.css';

interface UserListProps {
  userList: UserInfo[];
}

function cmpUsers(a: UserInfo, b: UserInfo) {
  return a.email < b.email ? -1 : a.email > b.email ? 1 : 0;
}

export const UserList = ({ userList }: UserListProps) => {
  const profile = useSelector(Selectors.profile);
  const dispatch = useDispatch();

  const handleName = (user: UserInfo, name: string) => {
    dispatch(Actions.updateUser({ email: user.email, name }));
  };

  const handleAllowed = (user: UserInfo, allowed: boolean) => {
    dispatch(Actions.updateUser({ email: user.email, allowed }));
  };

  // nobody can take away their own access, because they couldn't give it back
  const canChange = (user: UserInfo) => !!profile?.is_admin && user.email !== profile.email;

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
            <EditableString value={user.name} name="Name" onChanged={(name) => handleName(user, name)} />
          </div>
          <div className={styles.email}>
            {user.email}
            {user.is_admin && <span className={styles.adminNote}> · Admin</span>}
          </div>
          <div className={styles.admin}>{user.is_admin ? 'Yes' : 'No'}</div>
          <label className={styles.allowed}>
            <span>Allowed</span>
            <Switch
              aria-label={`${user.name} is allowed`}
              checked={user.allowed}
              disabled={!canChange(user)}
              onChange={(allowed) => handleAllowed(user, allowed)}
            />
          </label>
        </div>
      ))}
    </div>
  );
};
