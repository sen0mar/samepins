import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

/** OWASP's minimum, light enough for our server (docs/backend/auth.md "Passwords"). */
const SETTINGS: Settings = { memory: 19_456, passes: 2, parallelism: 1 };

const SALT_BYTES = 16;
const HASH_BYTES = 32;

// The usual way to store one: method, version, settings, salt, hash.
const STORED = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w+/]+)\$([\w+/]+)$/;

interface Settings {
  memory: number;
  passes: number;
  parallelism: number;
}

/** What we store instead of a password. Its settings are in it, so they can be raised later. */
export async function hashPassword(password: string): Promise<string> {
  const { memory, passes, parallelism } = SETTINGS;
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, { ...SETTINGS, salt, length: HASH_BYTES });
  const settings = `m=${String(memory)},t=${String(passes)},p=${String(parallelism)}`;

  return `$argon2id$v=19$${settings}$${base64(salt)}$${base64(hash)}`;
}

export async function verifyPassword(typed: { hash: string; password: string }): Promise<boolean> {
  const parts = STORED.exec(typed.hash);
  if (!parts) return false;

  const [, memory, passes, parallelism, salt = '', hash = ''] = parts;
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(typed.password, {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    salt: Buffer.from(salt, 'base64'),
    length: expected.length,
  });

  return timingSafeEqual(actual, expected);
}

function derive(
  password: string,
  { salt, length, ...settings }: Settings & { salt: Buffer; length: number },
): Promise<Buffer> {
  // An accent can be written in two ways, and keyboards differ: both are the same password.
  const message = password.normalize('NFKC');

  return argon2Async('argon2id', { ...settings, message, nonce: salt, tagLength: length });
}

/** The format leaves out base64's `=` at the end. */
function base64(bytes: Buffer): string {
  return bytes.toString('base64').replace(/=+$/, '');
}
