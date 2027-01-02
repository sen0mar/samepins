import { z } from 'zod';

// In the browser, the web's CSP forbids eval: without `jitless`, Zod probes `new Function()`
// when it builds an object schema and the browser logs a CSP violation. Servers keep Zod's
// faster eval path. Every schema takes `z` from here, so this always runs before one is built,
// and a page without schemas loads no Zod at all.
if ('document' in globalThis) z.config({ jitless: true });

export { z };
