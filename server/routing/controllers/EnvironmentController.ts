import { Service } from 'typedi';
import { Controller, Get } from '@tosarus/routing-express';
import { isAdmin } from '../../database';
import { getEnvironment } from '../../environment';
import { AppError } from '../../errors';
import { CheckSession, Email } from '../middleware';

/** Temporary: all variables of the server, INCLUDING SECRETS. Only for admins, and never in production. */
@Controller('/environment', [CheckSession])
@Service()
export class EnvironmentController {
  @Get()
  getVariables(@Email() email: string) {
    if (!getEnvironment()) {
      throw AppError.notFound('Only available in a test environment');
    }
    if (!isAdmin(email)) {
      throw AppError.forbidden('Only available to admins');
    }
    return { ...process.env };
  }
}
