import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { app } from './app';

describe('getLoginMethods', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('returns the login methods from the sync server', async () => {
    const methods = [
      { method: 'password', displayName: 'Password', active: true },
    ];
    fetchMock.mockResolvedValue({
      json: async () => ({ methods }),
    });

    const result = await app.handlers['subscribe-get-login-methods']();

    expect(result).toEqual({ methods });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://test.env/account/login-methods',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  // Fake timers cannot drive Node's internal AbortSignal.timeout timer, so
  // this test waits out the real 10s timeout.
  it('aborts the request instead of hanging when the server stalls', async () => {
    fetchMock.mockImplementation((_url, { signal }) => {
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });
    });

    // Note: Date.now is frozen by the test setup, so measure with
    // performance.now instead.
    const started = performance.now();
    await expect(
      app.handlers['subscribe-get-login-methods'](),
    ).rejects.toMatchObject({ name: 'TimeoutError' });
    const elapsed = performance.now() - started;

    // Proves the call waited for the 10s timeout instead of failing fast.
    expect(elapsed).toBeGreaterThanOrEqual(9500);
  }, 15_000);
});
