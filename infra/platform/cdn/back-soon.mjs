// CloudFront calls this Lambda when the server fails (../back-soon.tf). Every address gets the
// same page. 503 tells search engines to come back later instead of forgetting our pages.
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('./back-soon.html', import.meta.url), 'utf8');

export const handler = async () => ({
  statusCode: 503,
  headers: {
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy':
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
    'retry-after': '120',
  },
  body: page,
});
