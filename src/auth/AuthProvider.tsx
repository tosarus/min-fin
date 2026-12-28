import React, { useEffect, useReducer, useState } from 'react';
import { ApiError, UsersClient } from '../store';
import { authDone, authError, initialState, reducer } from './AuthState';

const AuthContext = React.createContext(initialState);
export const useAuth = () => React.useContext(AuthContext);

// the server opens /?login=... when somebody couldn't be signed in
const loginErrors: Record<string, string> = {
  denied:
    "Min Fin isn't open to the public yet. If you have an invitation, sign in with the Google account that was invited.",
  failed: 'Sign-in failed. Please try again.',
};
const getLoginError = () => loginErrors[new URLSearchParams(window.location.search).get('login') ?? ''];

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [loginError] = useState(getLoginError);
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    if (loginError) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    new UsersClient()
      .authenticate()
      .then((world) => dispatch(authDone(world)))
      .catch((error: Error) => {
        const signedOut = error instanceof ApiError && error.status === 401;
        if (signedOut && loginError) {
          dispatch(authError(new Error(loginError)));
        } else {
          dispatch(signedOut ? authDone() : authError(error));
        }
      });
  }, [loginError]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};
