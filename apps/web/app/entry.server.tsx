// React Router's default Node entry (@react-router/dev), plus the CSP nonce: React Router's
// and React's inline scripts and our theme script carry it (docs/frontend/platform.md).
import { createReadableStreamFromReadable } from '@react-router/node';
import { isbot } from 'isbot';
import { PassThrough } from 'node:stream';
import { renderToPipeableStream, type RenderToPipeableStreamOptions } from 'react-dom/server';
import { ServerRouter, type EntryContext, type RouterContextProvider } from 'react-router';
import { NonceContext, nonceRouterContext } from './lib/csp';
import { ErrorSettingsContext } from './lib/error-tracking';
import { errorSettings } from './lib/server/error-tracker.server';
import { logFailure, logServerError } from './lib/server/log-error.server';

export const streamTimeout = 5_000;

/** React Router calls this for each error on the server, except a response our own code throws. */
export const handleError = logServerError;

// eslint-disable-next-line max-params, soft/max-params -- React Router calls the entry with these five arguments
export default function handleRequest(
  request: Request,
  status: number,
  headers: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
): Promise<Response> {
  if (request.method.toUpperCase() === 'HEAD') {
    return Promise.resolve(new Response(null, { status, headers }));
  }

  const nonce = loadContext.get(nonceRouterContext) || undefined;
  const userAgent = request.headers.get('user-agent');
  // Bots get the whole page at once; people get the shell first, then the rest as it streams.
  const readyOption: keyof RenderToPipeableStreamOptions =
    (userAgent && isbot(userAgent)) || routerContext.isSpaMode ? 'onAllReady' : 'onShellReady';

  return new Promise((resolve, reject) => {
    let statusCode = status;
    let shellRendered = false;

    const { pipe, abort } = renderToPipeableStream(
      <NonceContext value={nonce}>
        <ErrorSettingsContext value={errorSettings}>
          <ServerRouter context={routerContext} url={request.url} {...(nonce && { nonce })} />
        </ErrorSettingsContext>
      </NonceContext>,
      {
        nonce,
        [readyOption]() {
          shellRendered = true;
          const body = new PassThrough({
            final(callback) {
              clearTimeout(timeout);
              callback();
            },
          });

          headers.set('Content-Type', 'text/html');
          pipe(body);
          resolve(
            new Response(createReadableStreamFromReadable(body), { headers, status: statusCode }),
          );
        },
        onShellError: reject,
        onError(error: unknown) {
          statusCode = 500;
          // Errors before the shell are logged by React Router; later ones only here.
          if (shellRendered) logFailure(error);
        },
      },
    );

    // Abort after the stream timeout, leaving time to flush the rejected boundaries.
    const timeout = setTimeout(abort, streamTimeout + 1000);
  });
}
