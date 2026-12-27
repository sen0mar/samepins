/** What the web server logs when a page fails. For now what React Router does by itself. */
export function logServerError(error: unknown, context: { request: Request }): void {
  if (!context.request.signal.aborted) console.error(error);
}
