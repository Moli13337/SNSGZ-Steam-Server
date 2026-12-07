import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildHttpApp } from '../src/http/app.js';
import { registerServerRoutes } from '../src/http/server-routes.js';
import { loadConfig } from '../src/config.js';
import { noopLogger } from '../src/shared/logger.js';
import { DevelopmentTicketService } from '../src/modules/auth/auth-service.js';
import { FakeAccountRepository, FakeRoleRepository } from './support/fake-repositories.js';

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map(app => app.close()));
});

async function setup(devLogin = true) {
  const config = loadConfig({ DEV_LOGIN: String(devLogin), GAME_SERVER_URL: 'ws://127.0.0.1:8080/ws' });
  const accounts = new FakeAccountRepository();
  const roles = new FakeRoleRepository();
  const tickets = new DevelopmentTicketService({
    accounts, enabled: devLogin, ttlMs: 60_000, now: () => Date.now(),
  });
  const app = buildHttpApp({ config, logger: noopLogger });
  registerServerRoutes(app, { config, accounts, roles, tickets });
  apps.push(app);
  return { app, accounts, roles };
}

describe('server list and development auth HTTP routes', () => {
  it('returns the fields required by PFLoginPanel', async () => {
    const { app } = await setup();
    const response = await app.inject({ url: '/game/getServerList.php?lst=last&ac=tester' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      id: 1,
      sid: 1,
      name: 'S1',
      status: 1,
      server: 'ws://127.0.0.1:8080/ws',
      isNewAccount: 1,
      minSid: 1,
      maxSid: 1,
    });
  });

  it('rejects invalid list mode and issues a development ticket only when enabled', async () => {
    const { app } = await setup();
    const invalid = await app.inject({ url: '/game/getServerList.php?lst=invalid' });
    expect(invalid.statusCode).toBe(400);

    const login = await app.inject({
      method: 'POST', url: '/api/auth/dev', payload: { account: 'tester' },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().data.token).toHaveLength(43);

    const disabled = await setup(false);
    const denied = await disabled.app.inject({
      method: 'POST', url: '/api/auth/dev', payload: { account: 'tester' },
    });
    expect(denied.statusCode).toBe(401);
  });
});
