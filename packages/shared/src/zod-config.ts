import { z } from 'zod';

// In the browser, the web's CSP forbids eval: without `jitless`, Zod probes `new Function()`
// when it builds an object schema and the browser logs a CSP violation. Servers keep Zod's
// faster eval path. Imported first by index.ts, before any schema is built.
if ('document' in globalThis) z.config({ jitless: true });
