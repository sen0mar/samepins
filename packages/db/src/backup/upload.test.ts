import {
  startFakeAws,
  startOwnPostgres,
  type FakeAws,
  type OwnPostgres,
} from '@samepins/test-utils';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// The real upload program of the nightly backup (deploy/postgres/upload-backup.sh), against a
// stand-in for AWS.
const CONTENT = 'a dump\n';

let server: OwnPostgres;
let aws: FakeAws;

const upload = (file = '/tmp/test.dump', env: Record<string, string> = {}) =>
  server.run(['upload-backup.sh', file, 'samepins-backups', 'database/test.dump'], {
    AWS_REGION: 'eu-west-1',
    AWS_ROLE_ARN: 'arn:aws:iam::123456789012:role/backup',
    AWS_WEB_IDENTITY_TOKEN_FILE: '/tmp/token',
    AWS_ENDPOINT_URL_STS: aws.containerUrl,
    AWS_ENDPOINT_URL_S3: aws.containerUrl,
    UPLOAD_RETRIES: '1',
    ...env,
  });

beforeAll(async () => {
  [server, aws] = await Promise.all([startOwnPostgres(), startFakeAws()]);

  await server.run([
    'bash',
    '-c',
    `printf '%s' "$1" >/tmp/test.dump; printf pod.token.signed >/tmp/token`,
    '_',
    CONTENT,
  ]);
}, 120_000);

afterAll(async () => {
  await Promise.all([server.stop(), aws.stop()]);
});

beforeEach(() => {
  aws.requests.length = 0;
  aws.answerUploadsWith(200);
});

describe('upload-backup.sh', () => {
  it("swaps the pod's token for the backup role", async () => {
    await upload();

    const form = new URLSearchParams(aws.requests[0]?.body.toString());
    expect(Object.fromEntries(form)).toMatchObject({
      Action: 'AssumeRoleWithWebIdentity',
      RoleArn: 'arn:aws:iam::123456789012:role/backup',
      WebIdentityToken: 'pod.token.signed',
    });
  });

  it('sends the whole file, signed, with the checksum S3 compares it with', async () => {
    const { exitCode } = await upload();

    expect(exitCode).toBe(0);
    expect(aws.requests[1]).toMatchObject({
      method: 'PUT',
      path: '/samepins-backups/database/test.dump',
      headers: {
        'x-amz-security-token': 'fake/session+token==',
        'x-amz-checksum-sha256': createHash('sha256').update(CONTENT).digest('base64'),
      },
    });
    expect(aws.requests[1]?.body.toString()).toBe(CONTENT);
  });

  it('fails when S3 refuses the file', async () => {
    aws.answerUploadsWith(403);

    expect((await upload()).exitCode).not.toBe(0);
  });

  it('fails without calling S3 when there is no file', async () => {
    expect((await upload('/tmp/missing.dump')).exitCode).not.toBe(0);
    expect(aws.requests.filter(({ method }) => method === 'PUT')).toHaveLength(0);
  });

  it('never shows a credential in the list of running programs', async () => {
    const recordingCurl = '#!/bin/bash\necho "$@" >>/tmp/arguments\nexec /usr/bin/curl "$@"\n';
    await server.run([
      'bash',
      '-c',
      `mkdir -p /tmp/bin && printf '%s' "$1" >/tmp/bin/curl && chmod +x /tmp/bin/curl`,
      '_',
      recordingCurl,
    ]);

    const { exitCode } = await upload('/tmp/test.dump', {
      PATH: '/tmp/bin:/usr/local/bin:/usr/bin:/bin',
    });
    const { output } = await server.run(['cat', '/tmp/arguments']);

    expect(exitCode).toBe(0);
    expect(output).toContain('--upload-file');
    expect(output).not.toMatch(/FAKEKEY|secret|session\+token|pod\.token/);
  });

  it('never prints a credential', async () => {
    aws.answerUploadsWith(403);
    const { output } = await upload();

    expect(output).not.toMatch(/secret|session\+token|pod\.token/);
  });
});
