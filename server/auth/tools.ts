import { expressjwt, GetVerificationKey, Request } from 'express-jwt';
import jwksRsa from 'jwks-rsa';
import { AppError } from '../errors';
import { AuthConfig } from './config';
import { AuthUser } from './types';

export const getEmailFromRequest = (config: AuthConfig, req: Request) => {
  const emailField = config.audience + 'email';
  return req.auth![emailField];
};

export const fetchAuthUser = async (config: AuthConfig, req: Request) => {
  const res = await fetch(`${config.domain}userinfo`, {
    headers: { Authorization: req.headers.authorization || '' },
  });
  if (!res.ok) {
    throw new AppError(res.status, `Can't load the user profile: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as AuthUser;
};

export const checkToken = (config: AuthConfig) => {
  return expressjwt({
    secret: jwksRsa.expressJwtSecret({
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 5,
      jwksUri: `${config.domain}.well-known/jwks.json`,
    }) as unknown as GetVerificationKey,

    audience: config.audience,
    issuer: config.domain,
    algorithms: ['RS256'],
  });
};
