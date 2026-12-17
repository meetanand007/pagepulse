import type { Express } from 'express';
import type { Server } from 'node:http';

export interface SessionCheckResult {
  ok: boolean;
  sessionTimeZone: string;
  libraryDate: string;
}

export interface StartupRetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  maxTotalWaitMs?: number;
  verifyConnection: () => Promise<SessionCheckResult>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onRetry?: (info: {
    attempt: number;
    maxAttempts: number;
    delayMs: number;
    code: string;
    message: string;
  }) => void;
}

export interface StartServerDeps {
  app: Pick<Express, 'listen'>;
  port: number;
  verifyConnection: () => Promise<SessionCheckResult>;
  closeDatabase: () => Promise<void>;
  retryOptions?: Partial<
    Pick<
      StartupRetryOptions,
      'maxAttempts' | 'initialDelayMs' | 'maxDelayMs' | 'maxTotalWaitMs' | 'sleep' | 'now' | 'onRetry'
    >
  >;
  logger?: Pick<Console, 'log' | 'warn' | 'error'>;
}

const TRANSIENT_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ENOTFOUND',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_SEQUENCE_TIMEOUT',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'ER_CON_COUNT_ERROR',
  'ER_SERVER_SHUTDOWN',
  'ER_TOO_MANY_USER_CONNECTIONS',
  'ER_LOCK_WAIT_TIMEOUT',
]);

const PERMANENT_ERROR_CODES = new Set([
  'ER_ACCESS_DENIED_ERROR',
  'ER_DBACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_NOT_SUPPORTED_AUTH_MODE',
  'ER_UNKNOWN_TIME_ZONE',
  'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

const DEFAULT_MAX_ATTEMPTS = 6;
const DEFAULT_INITIAL_DELAY_MS = 1000;
const DEFAULT_MAX_DELAY_MS = 8000;
const DEFAULT_MAX_TOTAL_WAIT_MS = 30000;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code.length > 0) {
      return code;
    }
  }
  return 'UNKNOWN';
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

export function isTransientStartupError(err: unknown): boolean {
  const code = getErrorCode(err);
  if (PERMANENT_ERROR_CODES.has(code)) {
    return false;
  }
  if (TRANSIENT_ERROR_CODES.has(code)) {
    return true;
  }

  const message = getErrorMessage(err).toLowerCase();
  if (
    message.includes('expected mysql session time_zone') ||
    message.includes('invalid environment configuration') ||
    message.includes('access denied')
  ) {
    return false;
  }

  return (
    message.includes('econnrefused') ||
    message.includes('etimedout') ||
    message.includes('connection lost') ||
    message.includes('can\'t connect to mysql server') ||
    message.includes('server is starting')
  );
}

export async function initializeDatabaseWithRetry(
  options: StartupRetryOptions
): Promise<SessionCheckResult> {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const initialDelayMs = options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  const maxTotalWaitMs = options.maxTotalWaitMs ?? DEFAULT_MAX_TOTAL_WAIT_MS;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;

  const startedAt = now();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await options.verifyConnection();
    } catch (err) {
      lastError = err;
      const code = getErrorCode(err);
      const message = getErrorMessage(err);

      if (!isTransientStartupError(err)) {
        throw new Error(
          `Permanent database startup failure (${code}): ${message}`
        );
      }

      if (attempt >= maxAttempts) {
        break;
      }

      const elapsedMs = Math.max(0, now() - startedAt);
      const remainingWaitMs = maxTotalWaitMs - elapsedMs;
      if (remainingWaitMs <= 0) {
        break;
      }

      const exponentialDelay = Math.min(maxDelayMs, initialDelayMs * 2 ** (attempt - 1));
      const delayMs = Math.min(exponentialDelay, remainingWaitMs);

      options.onRetry?.({
        attempt,
        maxAttempts,
        delayMs,
        code,
        message,
      });

      await sleep(delayMs);
    }
  }

  const finalCode = getErrorCode(lastError);
  const finalMessage = getErrorMessage(lastError);
  throw new Error(
    `Database startup failed after ${maxAttempts} attempt(s) (${finalCode}): ${finalMessage}`
  );
}

export async function startServerWithDependencies(
  deps: StartServerDeps
): Promise<{ server: Server; shutdown: () => Promise<void> }> {
  const logger = deps.logger ?? console;

  let dbCheck: SessionCheckResult;
  try {
    dbCheck = await initializeDatabaseWithRetry({
      verifyConnection: deps.verifyConnection,
      ...deps.retryOptions,
      onRetry:
        deps.retryOptions?.onRetry ??
        (({ attempt, maxAttempts, delayMs, code, message }) => {
          logger.warn(
            `MySQL startup check attempt ${attempt}/${maxAttempts} failed (${code}): ${message}. Retrying in ${delayMs}ms...`
          );
        }),
    });
  } catch (err) {
    try {
      await deps.closeDatabase();
    } catch (closeErr) {
      logger.error(
        'Error closing database pool after startup failure:',
        getErrorMessage(closeErr)
      );
    }
    throw err;
  }

  logger.log(
    `MySQL connected (session time_zone=${dbCheck.sessionTimeZone}, libraryDate=${dbCheck.libraryDate})`
  );

  const server = deps.app.listen(deps.port, () => {
    logger.log(`PagePulse API listening on port ${deps.port} (/api/v1)`);
  });

  let shutdownPromise: Promise<void> | null = null;

  const shutdown = (): Promise<void> => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = new Promise<void>((resolve) => {
      server.close((closeErr) => {
        if (closeErr) {
          logger.error('Error closing HTTP server:', getErrorMessage(closeErr));
        }
        void Promise.resolve()
          .then(() => deps.closeDatabase())
          .catch((dbErr) => {
            logger.error('Error closing database pool during shutdown:', getErrorMessage(dbErr));
          })
          .finally(() => {
            resolve();
          });
      });

      if (typeof server.closeIdleConnections === 'function') {
        server.closeIdleConnections();
      }
    });

    return shutdownPromise;
  };

  return { server, shutdown };
}
