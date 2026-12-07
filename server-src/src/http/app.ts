import Fastify, { type FastifyInstance } from 'fastify';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../shared/logger.js';
import { AuthenticationError, ConflictError, ValidationError } from '../shared/errors.js';

export interface HttpAppOptions {
  config: ServerConfig;
  logger: Logger;
}

export function buildHttpApp(options: HttpAppOptions): FastifyInstance {
  const app = Fastify({
    logger: false,
    bodyLimit: 16_384,
    trustProxy: false,
  });

  app.get('/health', async () => ({
    status: 'ok',
    uptime: Math.floor(process.uptime()),
  }));

  app.setErrorHandler((error, _request, reply) => {
    const statusCode = typeof error === 'object' && error !== null
      && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : 500;
    const message = error instanceof Error ? error.message : String(error);
    const mappedStatus = error instanceof AuthenticationError ? 401
      : error instanceof ValidationError ? 400
        : error instanceof ConflictError ? 409
          : statusCode;
    options.logger.warn('http request failed', {
      statusCode: mappedStatus,
      error: message,
    });
    const responseStatus = mappedStatus < 500 ? mappedStatus : 500;
    return reply.code(responseStatus)
      .send({ result: responseStatus, errorMsg: responseStatus === 500 ? 'request failed' : message });
  });

  return app;
}
