import { Readable } from 'node:stream';
import type { StartedTestContainer } from 'testcontainers';
import { databaseUrl, superuserUrl } from './connection';
import { postgresContainer, TEST_PASSWORD } from './postgres-container';

/** How a program in the container ended. */
interface ProgramResult {
  exitCode: number;
  output: string;
}

/** A Postgres server for one test file alone, for tests about a whole server (backups). */
export interface OwnPostgres {
  superuserUrl: string;
  password: string;
  urlFor: (user: string, database: string) => string;
  run: (command: string[], env?: Record<string, string>) => Promise<ProgramResult>;
  /** What the server wrote in its log, up to the first line with this text. */
  logUntil: (text: string) => Promise<string>;
  addFile: (hostPath: string, path: string) => Promise<void>;
  sendFile: (path: string, to: OwnPostgres, folder: string) => Promise<void>;
  receive: (archive: Readable, folder: string) => Promise<void>;
  stop: () => Promise<void>;
}

/** Programs in it reach the test's own computer as `host.docker.internal`. */
export async function startOwnPostgres(): Promise<OwnPostgres> {
  const prepared = await postgresContainer();
  const container = await prepared
    .withExtraHosts([{ host: 'host.docker.internal', ipAddress: 'host-gateway' }])
    .start();

  return ownPostgres(container);
}

function ownPostgres(container: StartedTestContainer): OwnPostgres {
  const server = { host: container.getHost(), port: container.getMappedPort(5432) };

  return {
    superuserUrl: superuserUrl(server),
    password: TEST_PASSWORD,
    urlFor: (user, database) => databaseUrl(server, { user, database }),
    run: async (command, env = {}) => {
      const { exitCode, output } = await container.exec(command, { env });

      return { exitCode, output };
    },
    logUntil: async (text) => readUntil(await container.logs(), text),
    addFile: (hostPath, path) =>
      container.copyFilesToContainer([{ source: hostPath, target: path, mode: 0o644 }]),
    sendFile: async (path, to, folder) => {
      const archive = await container.copyArchiveFromContainer(path);

      await to.receive(Readable.from(archive), folder);
    },
    receive: (archive, folder) => container.copyArchiveToContainer(archive, folder),
    stop: async () => {
      await container.stop();
    },
  };
}

async function readUntil(stream: Readable, text: string): Promise<string> {
  let read = '';

  // Leaving the loop closes the stream, which otherwise stays open as long as the server runs.
  for await (const chunk of stream) {
    read += String(chunk);
    if (read.includes(text)) return read;
  }

  throw new Error(`the server stopped before it wrote "${text}"`);
}
