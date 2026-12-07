export type LogFields = Readonly<Record<string, unknown>>;

export interface Logger {
  child(bindings: LogFields): Logger;
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
}

const levelWeight = { debug: 10, info: 20, warn: 30, error: 40 } as const;
const sensitiveKey = /(?:authorization|authkey|token|password|passwd|secret|privatekey|cookie)/i;

function sanitize(value: unknown, key = '', seen = new WeakSet<object>()): unknown {
  if (sensitiveKey.test(key)) return '[REDACTED]';
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value === 'bigint') return value.toString();
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map(item => sanitize(item, '', seen));
  return Object.fromEntries(
    Object.entries(value).map(([childKey, childValue]) => [
      childKey,
      sanitize(childValue, childKey, seen),
    ]),
  );
}

class JsonLogger implements Logger {
  constructor(
    private readonly threshold: number,
    private readonly bindings: LogFields = {},
  ) {}

  child(bindings: LogFields): Logger {
    return new JsonLogger(this.threshold, { ...this.bindings, ...bindings });
  }

  debug(message: string, fields?: LogFields): void {
    this.write('debug', message, fields);
  }

  info(message: string, fields?: LogFields): void {
    this.write('info', message, fields);
  }

  warn(message: string, fields?: LogFields): void {
    this.write('warn', message, fields);
  }

  error(message: string, fields?: LogFields): void {
    this.write('error', message, fields);
  }

  private write(level: keyof typeof levelWeight, message: string, fields?: LogFields): void {
    if (levelWeight[level] < this.threshold) return;
    const sanitized = sanitize({ ...this.bindings, ...fields });
    const record = {
      time: new Date().toISOString(),
      level,
      message,
      ...(sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)
        ? sanitized
        : {}),
    };
    const line = JSON.stringify(record);
    if (level === 'error') process.stderr.write(`${line}\n`);
    else process.stdout.write(`${line}\n`);
  }
}

export function createLogger(level: keyof typeof levelWeight = 'info'): Logger {
  return new JsonLogger(levelWeight[level]);
}

export const noopLogger: Logger = {
  child: () => noopLogger,
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};
