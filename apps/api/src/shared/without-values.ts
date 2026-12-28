type Fields = Record<string, unknown>;
type Seen = Map<object, object>;

// Where Postgres' errors hold values: what its own log calls DETAIL, HINT, CONTEXT and QUERY.
const POSTGRES_FIELDS = new Set(['params', 'detail', 'hint', 'where', 'internalQuery']);
const DRIZZLE_FIELDS = new Set(['params']);
const NO_FIELDS = new Set<string>();

// Postgres' codes have five characters. It quotes the value in its message when it can't read one
// (class 22: `… type uuid: "abc"`), or can't read the search in one (42601).
const POSTGRES_CODE = /^[0-9A-Z]{5}$/;
const QUOTES_VALUE = /^(22|42601)/;
const QUOTED = /"[^]*"/;

// Drizzle ends its message with the values. A value may hold anything, so all that follows goes.
const DRIZZLE_VALUES = /\nparams: [^]*$/;

/**
 * A copy of what is logged as an error, without the values of a database query. It never throws:
 * a log line about an error must not cause another one.
 */
export function withoutValues(logged: unknown): unknown {
  try {
    return clean(logged, new Map());
  } catch {
    return new Error('an error that could not be read');
  }
}

function clean(value: unknown, seen: Seen): unknown {
  if (typeof value === 'string') return value.replace(DRIZZLE_VALUES, '');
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
  for (const item of list) copy.push(clean(item, seen));

  return copy;
}

/** With the same prototype, so the log still shows the kind of error. */
function copyError(error: Error, seen: Seen): object {
  const copy = copyFields(
    error,
    Object.create(Object.getPrototypeOf(error) as object) as object,
    seen,
  );
  const message = cleanMessage(error);

  Object.defineProperty(copy, 'message', field(message, false));
  Object.defineProperty(copy, 'stack', field(cleanStack(error, message), false));

  return copy;
}

function copyFields(source: object, copy: object, seen: Seen): object {
  const holdsValues = valueFields(source);
  seen.set(source, copy);

  for (const [name, isShown] of fieldNames(source)) {
    if (holdsValues.has(name)) continue;

    try {
      const value = clean((source as Fields)[name], seen);
      // A function isn't logged, but pino calls a cause that is one.
      if (typeof value !== 'function') Object.defineProperty(copy, name, field(value, isShown));
    } catch {
      // It can't be read, so it can't be logged either.
    }
  }

  return copy;
}

function valueFields(source: object): Set<string> {
  if (isPostgres(source)) return POSTGRES_FIELDS;

  // Drizzle's error: the query and its values.
  return 'query' in source ? DRIZZLE_FIELDS : NO_FIELDS;
}

/**
 * Hidden fields too: that is how JavaScript keeps an error's cause. And inherited ones, which only
 * the original can read in some errors, like the timeout of a request.
 */
function fieldNames(source: object): Map<string, boolean> {
  const names = new Map(Object.getOwnPropertyNames(source).map((name) => [name, false]));
  for (const name in source) names.set(name, true);

  return names;
}

function field(value: unknown, isShown: boolean): PropertyDescriptor {
  return { value, enumerable: isShown, configurable: true, writable: true };
}

/** Someone may have put anything in an error's message. */
function messageOf({ message }: { message: unknown }): string {
  return typeof message === 'string' ? message : '';
}

function cleanMessage(error: Error): string {
  const message = messageOf(error).replace(DRIZZLE_VALUES, '');

  return quotesValue(error) ? message.replace(QUOTED, '<value>') : message;
}

/**
 * A stack trace starts with the message, then lists the calls. The message is taken out as a whole,
 * because a value in it may look like a call.
 */
function cleanStack(error: Error, message: string): string | undefined {
  const stack: unknown = error.stack;
  if (typeof stack !== 'string') return undefined;
  if (!quotesValue(error) && !DRIZZLE_VALUES.test(stack)) return stack;

  const original = messageOf(error);
  const start = stack.indexOf(original);
  const name = stack.slice(0, start);
  const calls = stack.slice(start + original.length);
  const isFirst = start >= 0 && !name.includes('\n');
  const isWhole = calls === '' || calls.startsWith('\n    at ');

  // Someone changed the message later: no telling where the values in the trace end.
  return isFirst && isWhole ? name + message + calls : message;
}

function isPostgres(source: object): source is { code: string } {
  const { code } = source as Fields;

  return typeof code === 'string' && POSTGRES_CODE.test(code);
}

function quotesValue(error: Error): boolean {
  return isPostgres(error) && QUOTES_VALUE.test(error.code);
}

function isPlainObject(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}
