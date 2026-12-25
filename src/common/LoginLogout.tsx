import React from 'react';
import { useDispatch } from 'react-redux';
import { Button, ButtonProps } from '@mui/material';
import { useAuth } from '../auth';
import { Actions } from '../store';
import { AuthClient } from '../store/clients';

export const LoginLogout = ({ ...props }: ButtonProps) => {
  const { isAuthenticated } = useAuth();
  const dispatch = useDispatch();
  const handleLogin = () => window.location.assign(AuthClient.loginUrl);
  const handleLogout = () => {
    new AuthClient()
      .logout()
      .then(() => window.location.assign('/'))
      .catch((error) => dispatch(Actions.reportError(`Signing out: ${error}`, 5000)));
  };

  return (
    <Button onClick={isAuthenticated ? handleLogout : handleLogin} {...props}>
      {isAuthenticated ? 'Logout' : 'Login'}
    </Button>
  );
};
