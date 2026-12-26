import { resolve } from 'node:path';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';

// The same image as Docker Compose and the cluster (docs/database/operations.md "Tests").
const IMAGE_CONTEXT = resolve(import.meta.dirname, '../../../../deploy/postgres');
const IMAGE_NAME = 'samepins/postgres:test';

export const SUPERUSER = 'postgres';

/** Every role gets this password in tests: the container only listens on the laptop or CI runner. */
export const TEST_PASSWORD = 'test';

// Tests need no durability: skip disk flushes and keep the data in memory (tmpfs).
const FAST_SETTINGS = [
  '-c',
  'fsync=off',
  '-c',
  'synchronous_commit=off',
  '-c',
  'full_page_writes=off',
];

/**
 * Starts one Postgres container per test project, labelled so each project gets its own. It is
 * reused between runs on the laptop.
 */
export async function startPostgres(project: string): Promise<StartedTestContainer> {
  const container = await postgresContainer();

  return container.withLabels({ 'dev.samepins.test-project': project }).withReuse().start();
}

/** Builds the image (cached after the first run) and prepares a container with an empty Postgres. */
export async function postgresContainer(): Promise<GenericContainer> {
  const image = await GenericContainer.fromDockerfile(IMAGE_CONTEXT)
    .withCache(true)
    .build(IMAGE_NAME, { deleteOnExit: false });

  return image
    .withEnvironment({ POSTGRES_PASSWORD: TEST_PASSWORD })
    .withCommand([
      'postgres',
      '-c',
      'config_file=/etc/postgresql/postgresql.conf',
      ...FAST_SETTINGS,
    ])
    .withTmpFs({ '/var/lib/postgresql': 'rw' })
    .withExposedPorts(5432)
    .withHealthCheck({
      // Over TCP: the image's first-start server listens on a socket only, so it doesn't count.
      test: ['CMD', 'pg_isready', '-h', '127.0.0.1', '-U', SUPERUSER],
      interval: 500,
      timeout: 3000,
      retries: 60,
    })
    .withWaitStrategy(Wait.forHealthCheck());
}
