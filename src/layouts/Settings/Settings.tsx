import React, { useCallback, useState } from 'react';
import { Button } from 'antd';
import { useSelector } from 'react-redux';
import { PlusOutlined } from '@ant-design/icons';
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
  const fullContent = profile?.allowed ?? false;
  // an admin whose access is switched off has no rights
  const isAdmin = fullContent && !!profile?.is_admin;
  const [inviting, setInviting] = useState(false);
  const closeInvitation = useCallback(() => setInviting(false), []);

  const invite = isAdmin && (
    <Button icon={<PlusOutlined />} onClick={() => setInviting(true)}>
      Invite
    </Button>
  );

  return (
    <div className={isPhone ? page.screen : `${page.page} ${styles.scroll}`}>
      <div className={styles.settings}>
        <Title>Settings</Title>
        <Section action={invite} title={isAdmin ? 'Users' : 'Your info'}>
          {renderUserList((userList) => (
            <UserList inviting={inviting} onInviteEnd={closeInvitation} userList={userList} />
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
