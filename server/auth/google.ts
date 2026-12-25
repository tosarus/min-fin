import { createHash, randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';
import { AuthConfig } from './config';
import { AuthUser } from './types';

// Sign-in with Google, see https://developers.google.com/identity/openid-connect/openid-connect
const LOGIN_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const TIMEOUT_MS = 10_000;

/** One-time values that tie Google's answer to the browser that started the login. */
export type LoginAttempt = {
  state: string;
  nonce: string;
  verifier: string;
};

const random = () => randomBytes(32).toString('base64url');

const getCallbackUrl = (config: AuthConfig) => `${config.appUrl}/api/auth/callback`;

export const createLoginAttempt = (): LoginAttempt => ({ state: random(), nonce: random(), verifier: random() });

export const getLoginUrl = (config: AuthConfig, { state, nonce, verifier }: LoginAttempt) => {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: getCallbackUrl(config),
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
    nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  return `${LOGIN_URL}?${params}`;
};

// The signature isn't checked: the token comes straight from Google over HTTPS,
// never through the browser. Google's guide allows that.
const readIdToken = (config: AuthConfig, login: LoginAttempt, idToken: string): AuthUser => {
  const claims = jwt.decode(idToken, { json: true });
  if (!claims || !ISSUERS.includes(claims.iss ?? '')) {
    throw new Error('The ID token is not from Google');
  }
  if (claims.aud !== config.clientId) {
    throw new Error('The ID token is for another app');
  }
  if (!claims.exp || claims.exp * 1000 <= Date.now()) {
    throw new Error('The ID token has expired');
  }
  if (claims.nonce !== login.nonce) {
    throw new Error('The ID token is for another login');
  }
  if (!claims.email || claims.email_verified !== true) {
    throw new Error('Google has not verified the email');
  }
  const { email, name, picture } = claims;
  return { email, name: name || email, picture };
};

/** Exchanges the code that Google sent to the callback for the user who signed in. */
export const fetchGoogleUser = async (config: AuthConfig, login: LoginAttempt, code: string): Promise<AuthUser> => {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: getCallbackUrl(config),
      grant_type: 'authorization_code',
      code,
      code_verifier: login.verifier,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const { id_token, error } = await res.json();
  if (!res.ok || !id_token) {
    throw new Error(`Google refused the code: ${res.status} ${error}`);
  }
  return readIdToken(config, login, id_token);
};
