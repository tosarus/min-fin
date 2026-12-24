import { Service } from 'typedi';
import { Controller, Get } from '@tosarus/routing-express';

@Controller('/public')
@Service()
export class PublicController {
  constructor() {}

  @Get('/version')
  getVersion() {
    const { RENDER_GIT_COMMIT, HEROKU_RELEASE_VERSION, HEROKU_BUILD_COMMIT } = process.env;
    const commit = (RENDER_GIT_COMMIT || HEROKU_BUILD_COMMIT)?.substring(0, 8);
    return [HEROKU_RELEASE_VERSION, commit].filter(Boolean).join('.') || 'dev';
  }
}
