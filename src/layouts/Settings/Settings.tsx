import React from 'react';
import { useSelector } from 'react-redux';
import { Footer, Title, useDispatchedRender, useIsPhone } from '../../common';
import { Actions, Selectors } from '../../store';
import page from '../Page.module.css';
import { RemovedAccountList } from './RemovedAccountList';
import { Section } from './Section';
import styles from './Settings.module.css';
import { SignedInUser } from './SignedInUser';
import { TransactionManager } from './TransactionManager';
import { UserList } from './UserList';
import { WorkbookList } from './WorkbookList';

export const Settings = () => {
  const profile = useSelector(Selectors.profile);
  const renderUserList = useDispatchedRender(Selectors.userList, Actions.loadUserList, (list) => list.length == 0);
  const isPhone = useIsPhone();
  const isAdmin = profile?.is_admin ?? false;
  const fullContent = profile?.allowed ?? false;

  return (
    <div className={isPhone ? page.screen : `${page.page} ${styles.scroll}`}>
      <div className={styles.settings}>
        <Title>Settings</Title>
        <Section title={isAdmin ? 'Users' : 'Your info'}>
          {renderUserList((userList) => (
            <UserList userList={userList} />
          ))}
        </Section>
        {fullContent && (
          <>
            <WorkbookList />
            <RemovedAccountList />
            <TransactionManager />
          </>
        )}
        {isPhone && (
          <>
            <SignedInUser />
            <Footer />
          </>
        )}
      </div>
    </div>
  );
};
