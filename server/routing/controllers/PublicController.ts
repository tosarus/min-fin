import { Service } from 'typedi';
import { AppInfo } from '@shared/types';
import { Controller, Get } from '@tosarus/routing-express';
import { getEnvironment } from '../../environment';

@Controller('/public')
@Service()
export class PublicController {
  constructor() {}

  @Get('/info')
  getInfo(): AppInfo {
    const { RENDER_GIT_COMMIT, HEROKU_RELEASE_VERSION, HEROKU_BUILD_COMMIT } = process.env;
    const commit = (RENDER_GIT_COMMIT || HEROKU_BUILD_COMMIT)?.substring(0, 8);
    const version = [HEROKU_RELEASE_VERSION, commit].filter(Boolean).join('.') || 'dev';
    return { version, environment: getEnvironment() };
  }
}
