import { Container } from 'typedi';
import { useContainer, useRoutingControllers } from '@tosarus/routing-express';
import { setupBank } from '../bank';
import { Configuration } from '../config';
import { controllers } from './controllers';
import { AUTH_CONFIG } from './injectTokens';

export const makeRouter = ({ auth: authConfig, bank }: Configuration) => {
  Container.set(AUTH_CONFIG, authConfig);
  setupBank(bank);

  useContainer(Container);

  return useRoutingControllers({
    controllers,
    // Forward controller-action errors to Express (next(err)) so the single
    // handleErrors middleware in server/app.ts owns every error response.
    defaultErrorHandler: false,
  });
};
