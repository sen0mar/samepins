import { describe, expect, it, vi } from 'vitest';
import { createHealthService } from './health.service';

function setup(ping: () => Promise<void>) {
  let now = 0;
  const pingDatabase = vi.fn(ping);
  const service = createHealthService({ pingDatabase, now: () => now, cacheMs: 5000 });

  return { service, pingDatabase, advance: (ms: number) => (now += ms) };
}

describe('health service', () => {
  it('reports the database up when the ping works', async () => {
    const { service } = setup(() => Promise.resolve());

    await expect(service.isDatabaseUp()).resolves.toBe(true);
  });

  it('reports the database down when the ping fails', async () => {
    const { service } = setup(() => Promise.reject(new Error('connection refused')));

    await expect(service.isDatabaseUp()).resolves.toBe(false);
  });

  it('pings at most once every 5 seconds', async () => {
    const { service, pingDatabase, advance } = setup(() => Promise.resolve());

    await service.isDatabaseUp();
    advance(4999);
    await service.isDatabaseUp();
    expect(pingDatabase).toHaveBeenCalledTimes(1);

    advance(1);
    await service.isDatabaseUp();
    expect(pingDatabase).toHaveBeenCalledTimes(2);
  });

  it('stops being ready once shutdown begins', async () => {
    const { service } = setup(() => Promise.resolve());

    await expect(service.isReady()).resolves.toBe(true);

    service.beginShutdown();

    await expect(service.isReady()).resolves.toBe(false);
  });
});
