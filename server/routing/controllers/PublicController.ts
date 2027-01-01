import { Service } from 'typedi';
import { AppInfo } from '@shared/types';
import { Controller, Get } from '@tosarus/routing-express';
import { getBank } from '../../bank';
import { getEnvironment } from '../../environment';

@Controller('/public')
@Service()
export class PublicController {
  constructor() {}

  @Get('/info')
  getInfo(): AppInfo {
    const { RENDER_GIT_BRANCH, RENDER_GIT_COMMIT, RENDER_GIT_REPO_SLUG } = process.env;
    const environment = getEnvironment();
    return {
      commit: RENDER_GIT_COMMIT?.substring(0, 7) || 'dev',
      commitUrl:
        RENDER_GIT_COMMIT && RENDER_GIT_REPO_SLUG
          ? `https://github.com/${RENDER_GIT_REPO_SLUG}/commit/${RENDER_GIT_COMMIT}`
          : undefined,
      environment,
      branch: environment && RENDER_GIT_BRANCH,
      bankSync: !!getBank(),
    };
  }
}
