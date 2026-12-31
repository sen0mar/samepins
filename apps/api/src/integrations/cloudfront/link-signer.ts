import { createPrivateKey, sign } from 'node:crypto';

/** Makes an address that CloudFront opens until a moment, and not after. */
export type LinkSigner = (url: string, expiresAt: Date) => string;

export interface LinkSignerKey {
  /** What CloudFront calls the public half, `K…` (output `cdn` of infra/platform). */
  id: string;
  /** The private half, in PEM. */
  privateKey: string;
}

/**
 * CloudFront's signed URLs with a "canned policy": this exact address, until then
 * (docs.aws.amazon.com/AmazonCloudFront, "Create a signed URL using a canned policy", checked
 * 31 Dec 2026).
 */
export function createLinkSigner({ id, privateKey }: LinkSignerKey): LinkSigner {
  const key = createPrivateKey(privateKey);

  return (url, expiresAt) => {
    const expires = Math.floor(expiresAt.getTime() / 1000);
    // CloudFront builds the same text to check the signature: not one space more.
    const policy = JSON.stringify({
      Statement: [{ Resource: url, Condition: { DateLessThan: { 'AWS:EpochTime': expires } } }],
    });
    const signature = forAddress(sign('sha256', Buffer.from(policy), key).toString('base64'));

    return `${url}?Expires=${String(expires)}&Signature=${signature}&Key-Pair-Id=${id}&Hash-Algorithm=SHA256`;
  };
}

/** Three characters of base64 mean something in an address: AWS says what to write instead. */
const forAddress = (base64: string) =>
  base64.replaceAll('+', '-').replaceAll('=', '_').replaceAll('/', '~');
