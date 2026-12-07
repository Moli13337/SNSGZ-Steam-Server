import { resolve } from 'node:path';

export interface ServerConfig {
  readonly nodeEnv: string;
  readonly host: string;
  readonly port: number;
  readonly logLevel: 'debug' | 'info' | 'warn' | 'error';
  readonly databasePath: string;
  readonly serverId: number;
  readonly serverIndex: number;
  readonly serverName: string;
  readonly gameServerUrl: string;
  readonly allowedOrigins: ReadonlySet<string>;
  readonly devLogin: boolean;
  readonly devTrustAccount: boolean;
  readonly authTtlMs: number;
  readonly heartbeatTimeoutMs: number;
  readonly maxFrameBytes: number;
  readonly maxStringBytes: number;
  readonly maxRoleLevel: number;
  readonly maxInitialCurrency: number;
  readonly initialGold: number;
  readonly initialDiamond: number;
  readonly sendGuideToNewRole: boolean;
  readonly enterCityAfterLogin: boolean;
}

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) throw new Error(`${name} must be a safe integer`);
  return value;
}

function boolean(env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  throw new Error(`${name} must be true/false or 1/0`);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = env.HOST || '127.0.0.1';
  const port = integer(env, 'PORT', 8080);
  const serverId = integer(env, 'SERVER_ID', 1);
  const serverIndex = integer(env, 'SERVER_INDEX', 1);
  const databasePath = env.DATABASE_PATH || './data/snsgz.sqlite';
  const devLogin = boolean(env, 'DEV_LOGIN', true);
  const devTrustAccount = devLogin && boolean(env, 'DEV_TRUST_ACCOUNT', true);
  const logLevel = (env.LOG_LEVEL || 'info') as ServerConfig['logLevel'];

  if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error('LOG_LEVEL must be debug, info, warn or error');
  }
  if (port < 0 || port > 65535) throw new Error('PORT must be between 0 and 65535');
  if (serverId <= 0 || serverIndex <= 0) throw new Error('server ids must be positive');
  if (integer(env, 'HEARTBEAT_TIMEOUT_MS', 15_000) < 3_000) {
    throw new Error('HEARTBEAT_TIMEOUT_MS must be at least 3000');
  }
  const maxFrameBytes = integer(env, 'MAX_FRAME_BYTES', 32_771);
  if (maxFrameBytes < 16 || maxFrameBytes > 32_771) {
    throw new Error('MAX_FRAME_BYTES must be between 16 and 32771');
  }
  const maxRoleLevel = integer(env, 'MAX_ROLE_LEVEL', 999);
  if (maxRoleLevel < 1 || maxRoleLevel > 32_767) {
    throw new Error('MAX_ROLE_LEVEL must be between 1 and 32767');
  }
  if (integer(env, 'MAX_INITIAL_CURRENCY', 999_999) < 0) {
    throw new Error('MAX_INITIAL_CURRENCY must be non-negative');
  }

  const loopback = ['127.0.0.1', '::1', 'localhost'].includes(host.toLowerCase());
  if (devLogin && !loopback) {
    throw new Error('DEV_LOGIN can only be enabled on a loopback HOST');
  }

  const allowedOrigins = new Set(
    (env.ALLOWED_ORIGINS || 'http://127.0.0.1,http://localhost')
      .split(',').map(value => value.trim()).filter(Boolean),
  );
  const gameServerUrl = env.GAME_SERVER_URL || `ws://127.0.0.1:${port}/ws`;
  const url = new URL(gameServerUrl);
  if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
    throw new Error('GAME_SERVER_URL must use ws:// or wss://');
  }

  return {
    nodeEnv: env.NODE_ENV || 'development',
    host,
    port,
    logLevel,
    databasePath: databasePath === ':memory:' ? databasePath : resolve(process.cwd(), databasePath),
    serverId,
    serverIndex,
    serverName: env.SERVER_NAME || 'S1',
    gameServerUrl,
    allowedOrigins,
    devLogin,
    devTrustAccount,
    authTtlMs: integer(env, 'AUTH_TTL_MS', 5 * 60_000),
    heartbeatTimeoutMs: integer(env, 'HEARTBEAT_TIMEOUT_MS', 15_000),
    maxFrameBytes: integer(env, 'MAX_FRAME_BYTES', 32_771),
    maxStringBytes: integer(env, 'MAX_STRING_BYTES', 65_535),
    maxRoleLevel,
    maxInitialCurrency: integer(env, 'MAX_INITIAL_CURRENCY', 999_999),
    initialGold: integer(env, 'INITIAL_GOLD', 999_999),
    initialDiamond: integer(env, 'INITIAL_DIAMOND', 999_999),
    sendGuideToNewRole: boolean(env, 'SEND_GUIDE_TO_NEW_ROLE', true),
    enterCityAfterLogin: boolean(env, 'ENTER_CITY_AFTER_LOGIN', true),
  };
}
