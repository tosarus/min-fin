import path from 'path';
import bodyParser from 'body-parser';
import compression from 'compression';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { BANK_SIGN_IN_PATH } from '@shared/types';
import { PLAID_SCRIPT } from './bank';
import { BankConfig } from './bank/config';
import { Configuration } from './config';
import apiRouter from './routing';
import { checkOrigin, handleErrors } from './routing/middleware';

/** Security headers. With a bank config, they let the page show Plaid's window. */
const setHeaders = (bank?: BankConfig) => {
  const plaidPages = new URL(PLAID_SCRIPT).origin;
  return helmet({
    contentSecurityPolicy: {
      // added to helmet's defaults
      directives: {
        // profile pictures come from Google
        'img-src': ["'self'", 'data:', 'https://*.googleusercontent.com'],
        ...(bank && {
          'script-src': ["'self'", plaidPages],
          'frame-src': [plaidPages],
          'connect-src': ["'self'", bank.plaid.url],
        }),
      },
    },
  });
};

const createApp = (config: Configuration) => {
  const app = express();

  // needed for express-rate-limit to see real client IPs
  app.set('trust proxy', config.server.trustProxy);

  app.use(
    compression({
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          // don't compress responses with this request header
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  const headers = setHeaders();
  const signInHeaders = setHeaders(config.bank);
  app.use((req, res, next) => (req.path === BANK_SIGN_IN_PATH ? signInHeaders : headers)(req, res, next));

  app.use(bodyParser.json(config.bodyParser.json));

  app.use(morgan(config.morgan.format));

  app.use(express.static(path.resolve(__dirname, config.client.root)));

  app.use('/api', rateLimit(config.rateLimit), checkOrigin(config.auth.appUrl), apiRouter(config));

  app.use((_, res) => {
    res.sendFile(path.resolve(__dirname, config.client.root, 'index.html'));
  });

  app.use(handleErrors);

  return app;
};

export default createApp;
