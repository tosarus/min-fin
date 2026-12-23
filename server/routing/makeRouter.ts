import { Container } from 'typedi';
import { useContainer, useRoutingControllers } from '@tosarus/routing-express';
import { Configuration } from '../config';
import { controllers } from './controllers';
import { AUTH_CONFIG } from './injectTokens';
import { MAX_UPLOAD_SIZE } from './middleware';

export const makeRouter = ({ auth: authConfig }: Configuration) => {
  Container.set(AUTH_CONFIG, authConfig);

  useContainer(Container);

  return useRoutingControllers({
    controllers,
    // Forward controller-action errors to Express (next(err)) so the single
    // handleErrors middleware in server/app.ts owns every error response.
    defaultErrorHandler: false,
    uploadLimits: { fileSize: MAX_UPLOAD_SIZE, files: 1 },
  });
};
