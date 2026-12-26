import { createHash, createHmac } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';

interface SignedRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

const hmac = (key: Buffer | string, data: string) =>
  createHmac('sha256', key).update(data).digest();

/**
 * Whether the request is signed with this secret key, checked the way AWS does it (Signature
 * Version 4: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv-create-signed-request.html).
 */
export function isSignedWith(secretKey: string, request: SignedRequest): boolean {
  const match =
    /^AWS4-HMAC-SHA256 Credential=[^/]+\/([^,]+), ?SignedHeaders=([^,]+), ?Signature=(\w+)$/.exec(
      request.headers.authorization ?? '',
    );
  if (!match) return false;

  const [, scope = '', signedHeaders = '', signature] = match;
  const text = [
    'AWS4-HMAC-SHA256',
    String(request.headers['x-amz-date']),
    scope,
    sha256(canonicalRequest(request, signedHeaders)),
  ].join('\n');

  // The scope is day/region/service/aws4_request: each part makes the key more specific.
  const key = scope.split('/').reduce<Buffer | string>(hmac, `AWS4${secretKey}`);

  return (
    hmac(key, text).toString('hex') === signature &&
    coversAmazonHeaders(request, signedHeaders) &&
    hasHonestBodyHash(request)
  );
}

function canonicalRequest({ method, path, headers }: SignedRequest, signedHeaders: string): string {
  const names = signedHeaders.split(';');

  return [
    method,
    path,
    '',
    ...names.map((name) => `${name}:${String(headers[name]).trim()}`),
    '',
    signedHeaders,
    String(headers['x-amz-content-sha256']),
  ].join('\n');
}

/** Like S3, it wants every x-amz- header covered by the signature. */
function coversAmazonHeaders({ headers }: SignedRequest, signedHeaders: string): boolean {
  const covered = signedHeaders.split(';');

  return Object.keys(headers)
    .filter((name) => name.startsWith('x-amz-'))
    .every((name) => covered.includes(name));
}

function hasHonestBodyHash({ headers, body }: SignedRequest): boolean {
  const hash = String(headers['x-amz-content-sha256']);

  return hash === 'UNSIGNED-PAYLOAD' || hash === sha256(body);
}
