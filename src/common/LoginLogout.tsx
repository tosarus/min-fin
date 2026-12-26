import React from 'react';
import { Button, ButtonProps } from 'antd';
import { useDispatch } from 'react-redux';
import { GoogleOutlined, LogoutOutlined } from '@ant-design/icons';
import { Actions } from '../store';
import { AuthClient } from '../store/clients';

export const LoginButton = (props: ButtonProps) => (
  <Button href={AuthClient.loginUrl} icon={<GoogleOutlined />} type="primary" {...props}>
    Sign in with Google
  </Button>
);

export const LogoutButton = (props: ButtonProps) => {
  const dispatch = useDispatch();
  const handleLogout = () => {
    new AuthClient()
      .logout()
      .then(() => window.location.assign('/'))
      .catch((error) => dispatch(Actions.reportError(`Signing out: ${error}`, 5000)));
  };

  return (
    <Button icon={<LogoutOutlined />} onClick={handleLogout} {...props}>
      Logout
    </Button>
  );
};
