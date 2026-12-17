import type { Server } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import {
  initializeDatabaseWithRetry,
  isTransientStartupError,
  startServerWithDependencies,
  type SessionCheckResult,
} from '../src/startup';

const OK_CHECK: SessionCheckResult = {
  ok: true,
  sessionTimeZone: '+05:30',
  libraryDate: '2026-12-17',
};

function makeNodeError(message: string, code: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

describe('Backend startup database retry resilience', () => {
  it('succeeds on the first attempt and starts Express without retries or pool cleanup', async () => {
    const verifyConnection = vi.fn().mockResolvedValueOnce(OK_CHECK);
    const closeDatabase = vi.fn().mockResolvedValue(undefined);
    const listen = vi.fn((_port: number, cb?: () => void) => {
      cb?.();
      return { close: vi.fn((done?: () => void) => done?.()) } as unknown as Server;
    });
    const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() };

    const { shutdown } = await startServerWithDependencies({
      app: { listen },
      port: 4000,
      verifyConnection,
      closeDatabase,
      retryOptions: { sleep: vi.fn().mockResolvedValue(undefined) },
      logger,
    });

    expect(verifyConnection).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledWith(4000, expect.any(Function));
    expect(closeDatabase).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();

    await shutdown();
    expect(closeDatabase).toHaveBeenCalledTimes(1);
  });

  it('performs idempotent shutdown closing HTTP server before database pool even on close error', async () => {
    const events: string[] = [];
    const closeIdleConnections = vi.fn(() => {
      events.push('closeIdleConnections');
    });
    const closeServer = vi.fn((done?: (err?: Error) => void) => {
      events.push('httpCloseStart');
      setTimeout(() => {
        events.push('httpCloseDone');
        done?.(new Error('ERR_SERVER_NOT_RUNNING'));
      }, 10);
    });
    const closeDatabase = vi.fn(async () => {
      events.push('dbClose');
    });
    const verifyConnection = vi.fn().mockResolvedValueOnce(OK_CHECK);
    const listen = vi.fn((_port: number, cb?: () => void) => {
      cb?.();
      return { close: closeServer, closeIdleConnections } as unknown as Server;
    });
    const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() };

    const { shutdown } = await startServerWithDependencies({
      app: { listen },
      port: 4000,
      verifyConnection,
      closeDatabase,
      logger,
    });

    await Promise.all([shutdown(), shutdown(), shutdown()]);

    expect(closeServer).toHaveBeenCalledTimes(1);
    expect(closeIdleConnections).toHaveBeenCalledTimes(1);
    expect(closeDatabase).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['httpCloseStart', 'closeIdleConnections', 'httpCloseDone', 'dbClose']);
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('recovers from a temporary ECONNREFUSED failure on cold start and then starts Express', async () => {
    const verifyConnection = vi
      .fn()
      .mockRejectedValueOnce(makeNodeError('connect ECONNREFUSED 127.0.0.1:3306', 'ECONNREFUSED'))
      .mockResolvedValueOnce(OK_CHECK);
    const closeDatabase = vi.fn().mockResolvedValue(undefined);
    const sleep = vi.fn().mockResolvedValue(undefined);
    const listen = vi.fn((_port: number, cb?: () => void) => {
      cb?.();
      return { close: vi.fn((done?: () => void) => done?.()) } as unknown as Server;
    });
    const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() };

    await startServerWithDependencies({
      app: { listen },
      port: 4000,
      verifyConnection,
      closeDatabase,
      retryOptions: { sleep, now: () => 0 },
      logger,
    });

    expect(verifyConnection).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(1000);
    expect(listen).toHaveBeenCalledTimes(1);
    expect(closeDatabase).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it('uses bounded exponential backoff across multiple transient failures before succeeding', async () => {
    const verifyConnection = vi
      .fn()
      .mockRejectedValueOnce(makeNodeError('connect ECONNREFUSED', 'ECONNREFUSED'))
      .mockRejectedValueOnce(makeNodeError('getaddrinfo EAI_AGAIN mysql.railway.internal', 'EAI_AGAIN'))
      .mockRejectedValueOnce(makeNodeError('Connection lost during handshake', 'PROTOCOL_CONNECTION_LOST'))
      .mockResolvedValueOnce(OK_CHECK);
    const sleep = vi.fn().mockResolvedValue(undefined);
    const closeDatabase = vi.fn().mockResolvedValue(undefined);
    const listen = vi.fn((_port: number, cb?: () => void) => {
      cb?.();
      return { close: vi.fn((done?: () => void) => done?.()) } as unknown as Server;
    });

    await startServerWithDependencies({
      app: { listen },
      port: 8080,
      verifyConnection,
      closeDatabase,
      retryOptions: {
        maxAttempts: 6,
        initialDelayMs: 1000,
        maxDelayMs: 8000,
        maxTotalWaitMs: 30000,
        sleep,
        now: () => 0,
      },
      logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
    });

    expect(verifyConnection).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000, 4000]);
    expect(listen).toHaveBeenCalledTimes(1);
    expect(closeDatabase).not.toHaveBeenCalled();
  });

  it('closes database pool and does not start Express when retries are exhausted', async () => {
    const verifyConnection = vi
      .fn()
      .mockRejectedValue(makeNodeError('connect ETIMEDOUT', 'ETIMEDOUT'));
    const sleep = vi.fn().mockResolvedValue(undefined);
    const closeDatabase = vi.fn().mockResolvedValue(undefined);
    const listen = vi.fn();

    await expect(
      startServerWithDependencies({
        app: { listen },
        port: 4000,
        verifyConnection,
        closeDatabase,
        retryOptions: {
          maxAttempts: 4,
          initialDelayMs: 500,
          maxDelayMs: 4000,
          maxTotalWaitMs: 15000,
          sleep,
          now: () => 0,
        },
        logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
      })
    ).rejects.toThrow(/Database startup failed after 4 attempt\(s\) \(ETIMEDOUT\)/);

    expect(verifyConnection).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([500, 1000, 2000]);
    expect(closeDatabase).toHaveBeenCalledTimes(1);
    expect(listen).not.toHaveBeenCalled();
  });

  it('caps total startup wait time via maxTotalWaitMs', async () => {
    let fakeTime = 0;
    const sleep = vi.fn(async (ms: number) => {
      fakeTime += ms;
    });
    const verifyConnection = vi
      .fn()
      .mockRejectedValue(makeNodeError('connect ECONNREFUSED', 'ECONNREFUSED'));

    await expect(
      initializeDatabaseWithRetry({
        maxAttempts: 6,
        initialDelayMs: 1000,
        maxDelayMs: 8000,
        maxTotalWaitMs: 2500,
        verifyConnection,
        sleep,
        now: () => fakeTime,
      })
    ).rejects.toThrow(/Database startup failed after 6 attempt\(s\)/);

    expect(verifyConnection).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 1500]);
  });

  it('fails immediately without retrying on permanent auth or timezone errors and closes pool', async () => {
    const authErr = makeNodeError('Access denied for user', 'ER_ACCESS_DENIED_ERROR');
    expect(isTransientStartupError(authErr)).toBe(false);
    expect(
      isTransientStartupError(new Error('Expected MySQL session time_zone +05:30, got +00:00'))
    ).toBe(false);

    const verifyConnection = vi.fn().mockRejectedValueOnce(authErr);
    const sleep = vi.fn();
    const closeDatabase = vi.fn().mockResolvedValue(undefined);
    const listen = vi.fn();

    await expect(
      startServerWithDependencies({
        app: { listen },
        port: 4000,
        verifyConnection,
        closeDatabase,
        retryOptions: { sleep },
        logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
      })
    ).rejects.toThrow(/Permanent database startup failure \(ER_ACCESS_DENIED_ERROR\)/);

    expect(verifyConnection).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(closeDatabase).toHaveBeenCalledTimes(1);
    expect(listen).not.toHaveBeenCalled();
  });
});
