import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GenericContainer, Wait } from 'testcontainers';

const COMPOSE_FILE = resolve(import.meta.dirname, '../../../../compose.yaml');

/** The login of MinIO. ElasticMQ takes any. */
export const LOCAL_KEYS = { accessKeyId: 'test', secretAccessKey: 'test-secret' };

/** A service of AWS that runs here, in a container. */
export interface LocalService {
  endpoint: string;
  stop: () => Promise<void>;
}

/** The same image as on the laptop, named once in compose.yaml. */
function imageOf(service: string): string {
  const [, image] =
    new RegExp(`^  ${service}:\\n(?:    .*\\n)*?    image: (\\S+)`, 'm').exec(
      readFileSync(COMPOSE_FILE, 'utf8'),
    ) ?? [];
  if (!image) throw new Error(`compose.yaml names no image for ${service}`);

  return image;
}

async function start(container: GenericContainer, port: number): Promise<LocalService> {
  const started = await container.withExposedPorts(port).start();

  return {
    endpoint: `http://${started.getHost()}:${String(started.getMappedPort(port))}`,
    stop: async () => {
      await started.stop();
    },
  };
}

/** MinIO, which plays S3. */
export const startStorage = () =>
  start(
    new GenericContainer(imageOf('minio'))
      .withCommand(['server', '/data'])
      .withEnvironment({
        MINIO_ROOT_USER: LOCAL_KEYS.accessKeyId,
        MINIO_ROOT_PASSWORD: LOCAL_KEYS.secretAccessKey,
      })
      .withWaitStrategy(Wait.forHttp('/minio/health/live', 9000)),
    9000,
  );

/** ElasticMQ, which plays SQS. */
export const startQueues = () =>
  start(
    new GenericContainer(imageOf('elasticmq')).withWaitStrategy(Wait.forListeningPorts()),
    9324,
  );
