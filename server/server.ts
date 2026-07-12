import http from 'http';
import createApp from './app';
import createConfig from './config';
import createDb from './database';
import { getPool } from './database/db';

const config = createConfig();

process.on('uncaughtException', (err) => {
  console.error(err.stack || err);
  process.exit(1);
});

createDb(config)
  .then((info) => {
    const app = createApp(config);
    const server = http.createServer(app);
    server.listen(config.server.port, () => {
      console.log(
        'Running at http://localhost:%d in %s mode. Connected to %s',
        config.server.port,
        config.isProd ? 'prod' : 'dev',
        info
      );
    });

    const shutdown = (signal: NodeJS.Signals) => {
      console.log(`${signal}: shutting down...`);
      server.close(() => {
        getPool()
          .end()
          .then(() => process.exit(0))
          .catch((err) => {
            console.error(err.stack || err);
            process.exit(1);
          });
      });
      // Heroku allows 30s after SIGTERM; don't wait on lingering connections
      setTimeout(() => {
        console.error('shutdown timed out, exiting');
        process.exit(1);
      }, 10_000).unref();
    };

    process.on('SIGTERM', shutdown).on('SIGINT', shutdown);
  })
  .catch((err) => {
    console.error(err.stack || err);
    process.exit(1);
  });
