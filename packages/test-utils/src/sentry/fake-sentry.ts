import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

export interface FakeSentry {
  /** The address our code sends its errors to, as Sentry writes it. */
  dsn: string;
  /** Everything that arrived, exactly as sent. */
  received: string[];
  /** The errors in it. */
  events: () => Record<string, unknown>[];
  stop: () => Promise<void>;
}

export interface FakeSentryOptions {
  /** Takes what it gets and never answers, like a Sentry that is down. */
  isSilent?: boolean;
}

/** A Sentry of our own on localhost. */
export async function startFakeSentry({
  isSilent = false,
}: FakeSentryOptions = {}): Promise<FakeSentry> {
  const received: string[] = [];

  const server = createServer((req, res) => {
    void text(req).then((body) => {
      received.push(body);
      if (!isSilent) res.end('{}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    dsn: `http://madeupkey@127.0.0.1:${String(port)}/1`,
    received,
    events: () => received.map(eventOf),
    stop: () => stop(server),
  };
}

/** One line about the whole, one about the event, then the event. */
function eventOf(envelope: string): Record<string, unknown> {
  return JSON.parse(envelope.split('\n')[2] ?? '{}') as Record<string, unknown>;
}

function stop(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => {
      resolve();
    });
    server.closeAllConnections();
  });
}
