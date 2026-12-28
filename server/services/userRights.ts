import { UserInfo } from '@shared/types';
import { AppError } from '../errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+$/;

/** An admin whose access is switched off has no rights. */
export const isActiveAdmin = (user: UserInfo) => user.allowed && user.is_admin;

/** The email of a user to add, in the form it's saved in. */
export function readEmail(user?: { email?: string }) {
  const email = user?.email?.trim().toLowerCase() ?? '';
  if (!EMAIL_RE.test(email)) {
    throw AppError.badRequest(`"${email}" isn't an email address`);
  }
  return email;
}
