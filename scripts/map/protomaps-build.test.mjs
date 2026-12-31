import { describe, expect, it, vi } from 'vitest';
import { protomapsBuild } from './protomaps-build.mjs';

const answering = (body, init) => vi.fn(() => Promise.resolve(new Response(body, init)));

describe('protomapsBuild', () => {
  it('says how big the map is and when it was built', async () => {
    const headers = { 'content-length': '10', 'last-modified': 'Thu, 31 Dec 2026 09:04:51 GMT' };
    const ask = answering(null, { headers });

    expect(await protomapsBuild('20261231', ask).describe()).toEqual({
      size: 10,
      builtAt: new Date('2026-12-31T09:04:51Z'),
    });
    expect(ask.mock.calls[0][0]).toBe('https://build.protomaps.com/20261231.pmtiles');
  });

  it('knows nothing about a map that Protomaps no longer has', async () => {
    const build = protomapsBuild('20200101', answering(null, { status: 404 }));

    expect(await build.describe()).toBeNull();
  });

  it('says so when Protomaps has a problem', async () => {
    const build = protomapsBuild('20261231', answering(null, { status: 500 }));

    await expect(build.describe()).rejects.toThrow('500');
  });

  it('only takes pieces of the file it described: Protomaps may replace it meanwhile', async () => {
    const ask = answering('cdef', { status: 206, headers: { etag: '"one"' } });
    const build = protomapsBuild('20261231', ask);

    await build.describe();
    await build.read(2, 4);

    expect(ask.mock.calls[1][1].headers['if-match']).toBe('"one"');
  });

  it('asks for one piece only', async () => {
    const ask = answering('cdef', { status: 206 });

    expect((await protomapsBuild('20261231', ask).read(2, 4)).toString()).toBe('cdef');
    expect(ask.mock.calls[0][1].headers.range).toBe('bytes=2-5');
  });

  it('refuses the whole file: it would fill the memory', async () => {
    const build = protomapsBuild('20261231', answering('everything', { status: 200 }));

    await expect(build.read(2, 4)).rejects.toThrow('answered 200');
  });
});
