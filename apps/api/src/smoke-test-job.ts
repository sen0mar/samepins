import { getGuidePreview, getHealth, MAP_TILES } from '@samepins/shared';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, type Env } from './shared/config';

const jobEnvSchema = z.object({
  SITE_URL: z.url({ protocol: /^https?$/ }),
  /** 5 seconds apart, for each check. */
  ATTEMPTS: z.coerce.number().int().min(1).default(12),
  /** Our map is there to test: only CloudFront serves it, and an emergency can switch it off. */
  HAS_MAP: z.stringbool().default(false),
  /** A guide on sale, where CloudFront opens photos only with a signed link. */
  GUIDE_CODE: z.string().optional(),
});

const REQUEST_TIMEOUT_MS = 10_000;

/** The square that shows the whole world. */
const WORLD_TILE = MAP_TILES.replace('{z}/{x}/{y}', '0/0/0');

const SCRIPT = /\/assets\/[\w.-]+\.js/;

export interface CheckSiteOptions {
  siteUrl: string;
  logger: Logger;
  attempts: number;
  hasMap?: boolean;
  guideCode?: string | undefined;
  retryDelayMs?: number;
  fetch?: typeof globalThis.fetch;
}

type Read = (path: string) => Promise<string>;

/** Reads like a visitor; anything but 200 is an error ("back soon" is a 503). */
function siteReader({ siteUrl, fetch = globalThis.fetch }: CheckSiteOptions): Read {
  return async (path) => {
    const response = await fetch(new URL(path, siteUrl), {
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.status !== 200) throw new Error(`answered ${String(response.status)}`);

    return response.text();
  };
}

async function checkApi(read: Read): Promise<void> {
  getHealth.response.parse(JSON.parse(await read(getHealth.path)));
}

/** The page, and one of its scripts: a page without them looks fine and does nothing. */
async function checkHomePage(read: Read): Promise<void> {
  const script = SCRIPT.exec(await read('/'))?.[0];
  if (!script) throw new Error('loads no script');

  await read(script).catch((error: unknown) => {
    throw new Error(`its script ${script}: ${describe(error)}`);
  });
}

async function checkMap(read: Read): Promise<void> {
  await read(WORLD_TILE);
}

/** The page, and its cover: the signed link opens it, and the same address without signature doesn't. */
async function checkGuide(read: Read, code: string): Promise<void> {
  const answer = await read(getGuidePreview.path.replace(':code', code));
  const { slug, cover } = getGuidePreview.response.parse(JSON.parse(answer));
  await read(`/g/${code}/${slug}`);
  if (!cover) throw new Error('has no cover');

  const { pathname, search } = new URL(cover.thumbUrl);
  await read(pathname + search).catch((error: unknown) => {
    throw new Error(`its cover: ${describe(error)}`);
  });

  const isOpenToAll = await read(pathname).then(
    () => true,
    () => false,
  );
  if (isOpenToAll) throw new Error('its cover opens without a signed link');
}

/**
 * Visits the site as a visitor does. Each check gets a few tries: right after a rollout the way
 * in can need some seconds.
 */
export async function checkSite(options: CheckSiteOptions): Promise<void> {
  const { logger, attempts, hasMap = false, guideCode, retryDelayMs = 5000 } = options;
  const read = siteReader(options);

  const checks = {
    [getHealth.path]: checkApi,
    '/': checkHomePage,
    ...(hasMap && { [WORLD_TILE]: checkMap }),
    ...(guideCode && { [`/g/${guideCode}`]: (visit: Read) => checkGuide(visit, guideCode) }),
  };

  for (const [path, check] of Object.entries(checks)) {
    await retry(() => check(read), { attempts, retryDelayMs }).catch((error: unknown) => {
      throw new Error(`${path} ${describe(error)}`);
    });
    logger.info({ path }, 'works');
  }
}

async function retry(
  check: () => Promise<void>,
  { attempts, retryDelayMs }: { attempts: number; retryDelayMs: number },
): Promise<void> {
  for (let left = attempts - 1; ; left -= 1) {
    try {
      await check();

      return;
    } catch (error) {
      if (left === 0) throw error;
      await sleep(retryDelayMs);
    }
  }
}

/** `fetch` only says "fetch failed": the reason is in its cause. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);

  return error.cause ? `${error.message}: ${describe(error.cause)}` : error.message;
}

/** The Helm test after each deploy (docs/infra/ci-cd.md "Deploy order"): if it fails, Flux rolls back. */
export async function runSmokeTestJob(env: Env, logger: Logger): Promise<void> {
  const { SITE_URL, ATTEMPTS, HAS_MAP, GUIDE_CODE } = parseEnv(jobEnvSchema, env);

  await checkSite({
    siteUrl: SITE_URL,
    attempts: ATTEMPTS,
    hasMap: HAS_MAP,
    guideCode: GUIDE_CODE,
    logger,
  });
}
