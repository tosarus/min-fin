import React, { useEffect, useReducer, useState } from 'react';
import { ApiError, UsersClient } from '../store';
import { authDone, authError, initialState, reducer } from './AuthState';

const AuthContext = React.createContext(initialState);
export const useAuth = () => React.useContext(AuthContext);

// the server opens /?login=failed when Google's answer can't be accepted
const isLoginFailed = () => new URLSearchParams(window.location.search).get('login') === 'failed';

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [loginFailed] = useState(isLoginFailed);
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    if (loginFailed) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    new UsersClient()
      .authenticate()
      .then((world) => dispatch(authDone(world)))
      .catch((error: Error) => {
        const signedOut = error instanceof ApiError && error.status === 401;
        if (signedOut && loginFailed) {
          dispatch(authError(new Error('Sign-in failed. Please try again.')));
        } else {
          dispatch(signedOut ? authDone() : authError(error));
        }
      });
  }, [loginFailed]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};
