import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiGet,
  registerUnauthorizedHandler,
  setStoredToken,
} from '../src/lib/api';

describe('API client timeout, network, and error handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    setStoredToken(null);
  });

  it('maps network failures to a user-friendly NETWORK_ERROR', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(apiGet('/health')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('aborts hung requests after the timeout and throws REQUEST_TIMEOUT', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted.', 'AbortError'));
            });
          })
      )
    );

    const pending = apiGet('/books');
    const assertion = expect(pending).rejects.toMatchObject({
      name: 'ApiError',
      status: 408,
      code: 'REQUEST_TIMEOUT',
    });

    await vi.advanceTimersByTimeAsync(20_000);
    await assertion;
  });

  it('invokes unauthorized handler on 401 when a token is stored', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);
    setStoredToken('expired-token');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Invalid or expired access token' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    await expect(apiGet('/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('recovers cleanly on 500 responses with non-JSON bodies', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    );

    await expect(apiGet('/health')).rejects.toMatchObject({
      name: 'ApiError',
      status: 502,
      code: 'REQUEST_FAILED',
      message: 'Request failed with status 502',
    });
  });
});
