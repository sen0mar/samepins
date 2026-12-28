import type {
  ErrorEvent,
  Event,
  Exception,
  ExhaustiveDataCollection,
  StackFrame,
} from '@sentry/core';
import { withoutPrivateData } from './private-data';

/**
 * Everything Sentry's client may collect by itself, switched off. `allowedEvent` would drop it anyway,
 * but the browser's client decides after that whether Sentry may store the visitor's IP address.
 */
export const COLLECT_NOTHING: ExhaustiveDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
};

/** Sentry's own message, reduced to what we allow: a new version of its client can't add to it. */
export function allowedEvent(event: Event): ErrorEvent {
  return {
    type: undefined,
    // Without this, Sentry stores the address the message came from.
    sdk: { settings: { infer_ip: 'never' } },
    exception: { values: event.exception?.values?.map(allowedException) ?? [] },
    ...pick(event, [
      'event_id',
      'timestamp',
      'platform',
      'level',
      'release',
      'environment',
      'tags',
    ]),
  };
}

function allowedException(exception: Exception): Exception {
  const { type, value, stacktrace, mechanism } = exception;
  // A message may hold a perfect copy of a call. It stays in the message, which is cleaned.
  const frames = stacktrace?.frames?.filter((frame) => !value?.includes(placeOf(frame)));

  return {
    ...(type && { type: withoutPrivateData(type) }),
    ...(value && { value: withoutPrivateData(value) }),
    ...(frames && { stacktrace: { frames: frames.map(allowedFrame) } }),
    ...(mechanism && {
      mechanism: pick(mechanism, [
        'type',
        'handled',
        'source',
        'exception_id',
        'parent_id',
        'is_exception_group',
      ]),
    }),
  };
}

function allowedFrame(frame: StackFrame): StackFrame {
  return {
    ...pick(frame, ['lineno', 'colno', 'in_app']),
    ...(frame.function && { function: withoutPrivateData(frame.function) }),
    ...(frame.filename && { filename: frame.filename.replace(/[?#].*$/s, '') }),
  };
}

function placeOf({ filename, lineno, colno }: StackFrame): string {
  return [filename, lineno, colno].join(':');
}

/**
 * Tells two errors apart by their type and the calls that led to them. Not by the message: it may hold
 * something else each time, and then one broken page would count as many. Only when no call is in our
 * own code, as when a connection is refused, does the message count too.
 */
export function nameOf({ exception }: ErrorEvent): string {
  const names = exception?.values?.map(({ type, value, stacktrace }) => {
    const frames = stacktrace?.frames ?? [];
    const isOurs = frames.some(({ in_app }) => in_app);

    return [type, isOurs ? '' : value, ...frames.map(placeOf)];
  });

  return JSON.stringify(names);
}

function pick<Source extends object, Name extends keyof Source>(
  source: Source,
  names: Name[],
): Pick<Source, Name> {
  return Object.fromEntries(
    names.filter((name) => source[name] !== undefined).map((name) => [name, source[name]]),
  ) as Pick<Source, Name>;
}
