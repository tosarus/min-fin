import { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AuthConfig } from './config';
import { LoginAttempt } from './google';
import { AuthUser } from './types';

const MINUTE = 60 * 1000;

// Both cookies hold signed, expiring tokens. The purpose is part of the token,
// so that one can't be used in place of the other.
const SESSION = { name: 'min-fin-session', purpose: 'session', path: '/', maxAge: 30 * 24 * 60 * MINUTE };
const LOGIN = { name: 'min-fin-login', purpose: 'login', path: '/api/auth', maxAge: 10 * MINUTE };
type Cookie = typeof SESSION;

const cookieOptions = (config: AuthConfig, { path }: Cookie): CookieOptions => ({
  httpOnly: true,
  // sent when a link opens the app, but not with requests that other sites make
  sameSite: 'lax',
  secure: config.appUrl.startsWith('https:'),
  path,
});

const write = (config: AuthConfig, res: Response, cookie: Cookie, data: object) => {
  const { name, purpose, maxAge } = cookie;
  const token = jwt.sign(data, config.sessionSecret, {
    algorithm: 'HS256',
    audience: purpose,
    expiresIn: maxAge / 1000,
  });
  res.cookie(name, token, { ...cookieOptions(config, cookie), maxAge });
};

const read = <T>(config: AuthConfig, req: Request, { name, purpose }: Cookie): T | undefined => {
  const pairs = (req.headers.cookie ?? '').split(';').map((pair) => pair.trim());
  const token = pairs.find((pair) => pair.startsWith(`${name}=`))?.substring(name.length + 1);
  if (!token) {
    return undefined;
  }
  try {
    return jwt.verify(token, config.sessionSecret, { algorithms: ['HS256'], audience: purpose }) as T;
  } catch {
    // expired, changed or signed with an older secret
    return undefined;
  }
};

const clear = (config: AuthConfig, res: Response, cookie: Cookie) => {
  res.clearCookie(cookie.name, cookieOptions(config, cookie));
};

export const writeSession = (config: AuthConfig, res: Response, user: AuthUser) => write(config, res, SESSION, user);
export const readSession = (config: AuthConfig, req: Request) => read<AuthUser>(config, req, SESSION);
export const clearSession = (config: AuthConfig, res: Response) => clear(config, res, SESSION);

export const writeLogin = (config: AuthConfig, res: Response, login: LoginAttempt) => write(config, res, LOGIN, login);
export const readLogin = (config: AuthConfig, req: Request) => read<LoginAttempt>(config, req, LOGIN);
export const clearLogin = (config: AuthConfig, res: Response) => clear(config, res, LOGIN);
