// Where database errors hold values: Drizzle's list, and what Postgres itself leaves out of its log
// with `log_error_verbosity = terse` (deploy/postgres/postgresql.conf).
const VALUE_FIELDS = new Set(['params', 'detail', 'hint', 'where', 'internalQuery']);

// Drizzle ends its message with the values. A value may hold anything, so all that follows goes.
const VALUES_IN_TEXT = /\n?params: [^]*$/;

// Postgres' errors about a value it can't read (class 22) quote it: `… type uuid: "abc"`.
const UNREADABLE_VALUE = '22';
const QUOTED = /"[^]*"/;

type Seen = Map<object, object>;

/** A copy of what is logged as an error, without the values of a database query. */
export function withoutValues(value: unknown, seen: Seen = new Map()): unknown {
  if (typeof value !== 'object' || value === null) return value;

  const known = seen.get(value);
  if (known) return known;

  if (Array.isArray(value)) return copyList(value, seen);
  if (value instanceof Error) return copyError(value, seen);

  return isPlainObject(value) ? copyFields(value, {}, seen) : value;
}

function copyList(list: unknown[], seen: Seen): unknown[] {
  const copy: unknown[] = [];
  seen.set(list, copy);
  for (const item of list) copy.push(withoutValues(item, seen));

  return copy;
}

function copyError(error: Error, seen: Seen): Error {
  // The same prototype, so the log still shows the kind of error.
  const copy = copyFields(
    error,
    Object.create(Object.getPrototypeOf(error) as object) as Error,
    seen,
  );
  const message = cleanMessage(error);

  Object.defineProperty(copy, 'message', { value: message });
  Object.defineProperty(copy, 'stack', { value: cleanStack(error, message) });

  return copy;
}

/** Hidden fields too: that is how JavaScript keeps an error's cause. */
function copyFields<Copy extends object>(source: object, copy: Copy, seen: Seen): Copy {
  seen.set(source, copy);

  for (const [name, field] of Object.entries(Object.getOwnPropertyDescriptors(source))) {
    if (VALUE_FIELDS.has(name)) continue;

    Object.defineProperty(copy, name, {
      value: withoutValues(Reflect.get(source, name), seen),
      enumerable: field.enumerable ?? false,
      configurable: true,
      writable: true,
    });
  }

  return copy;
}

function cleanMessage(error: Error & { code?: unknown }): string {
  const message = error.message.replace(VALUES_IN_TEXT, '');
  const quotesValue = typeof error.code === 'string' && error.code.startsWith(UNREADABLE_VALUE);

  return quotesValue ? message.replace(QUOTED, '<value>') : message;
}

/**
 * A stack trace starts with the message, then lists the calls. The message is taken out as a whole,
 * because a value in it may look like a call.
 */
function cleanStack({ stack, message }: Error, cleaned: string): string | undefined {
  if (!stack || (message === cleaned && !VALUES_IN_TEXT.test(stack))) return stack;

  const start = stack.indexOf(message);
  const name = stack.slice(0, start);
  const calls = stack.slice(start + message.length);
  const isFirst = start >= 0 && !name.includes('\n');
  const isWhole = calls === '' || calls.startsWith('\n    at ');

  // Someone changed the message later: no telling where the values in the trace end.
  return isFirst && isWhole ? name + cleaned + calls : cleaned;
}

function isPlainObject(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}
