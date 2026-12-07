import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('uses safe local defaults', () => {
    const config = loadConfig({});
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(8080);
    expect(config.devLogin).toBe(true);
    expect(config.gameServerUrl).toBe('ws://127.0.0.1:8080/ws');
  });

  it('rejects development authentication on a non-loopback host', () => {
    expect(() => loadConfig({ HOST: '0.0.0.0' })).toThrow(/loopback/);
    expect(() => loadConfig({ HOST: '0.0.0.0', DEV_LOGIN: 'false' })).not.toThrow();
  });

  it('rejects invalid numeric values and URLs', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ GAME_SERVER_URL: 'http://example.com' })).toThrow(/ws:/);
    expect(loadConfig({ DEV_LOGIN: 'false' }).devTrustAccount).toBe(false);
    expect(() => loadConfig({ MAX_ROLE_LEVEL: '40000' })).toThrow(/MAX_ROLE_LEVEL/);
  });
});
