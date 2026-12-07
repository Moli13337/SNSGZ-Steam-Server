import { loadConfig } from './config.js';
import { createGameApplication } from './app.js';
import { createLogger } from './shared/logger.js';
import { closeDatabase, openDatabase } from './infrastructure/database/connection.js';
import { SqliteAccountRepository } from './modules/identity/infrastructure/sqlite-account-repository.js';
import { SqliteRoleRepository } from './modules/identity/infrastructure/sqlite-role-repository.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel).child({ component: 'main' });
  const db = openDatabase(config.databasePath);
  const accounts = new SqliteAccountRepository(db);
  const roles = new SqliteRoleRepository(db);
  const app = await createGameApplication({ config, logger, accounts, roles });

  await app.http.listen({ host: config.host, port: config.port });
  app.ws.attach(app.http.server);
  logger.info('server listening', {
    host: config.host,
    port: config.port,
    database: config.databasePath === ':memory:' ? ':memory:' : '[configured file]',
    devLogin: config.devLogin,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('shutting down', { signal });
    try {
      await app.close();
      closeDatabase(db);
      logger.info('shutdown complete');
    } catch (error) {
      logger.error('shutdown failed', { error });
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(error => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
