import { describe, expect, it } from 'vitest';
import { makeKubeconfig } from './cluster-keys.mjs';

const pem = (text) => Buffer.from(`-----BEGIN ${text}-----\n`).toString('base64');
const keys = { ca: pem('CA'), certificate: pem('CERTIFICATE'), key: pem('EC PRIVATE KEY') };

/** Like the server's own file, with what a session prints around it. */
const answer = ({ ca, certificate, key }, extra = '') => `
Starting session with SessionId: someone\r
apiVersion: v1\r
clusters:\r
- cluster:\r
    certificate-authority-data: ${ca}\r
    server: https://evil.example.com:6443\r
  name: default\r
users:\r
- name: default\r
  user:\r
    client-certificate-data: ${certificate}\r
    client-key-data: ${key}\r
${extra}`;

describe('makeKubeconfig', () => {
  it('takes the three keys, and nothing else', () => {
    const config = makeKubeconfig(answer(keys, '    exec: { command: touch }\r\n'));

    expect(JSON.parse(config)).toEqual({
      apiVersion: 'v1',
      kind: 'Config',
      'current-context': 'samepins',
      clusters: [
        {
          name: 'samepins',
          cluster: { server: 'https://127.0.0.1:6443', 'certificate-authority-data': keys.ca },
        },
      ],
      contexts: [{ name: 'samepins', context: { cluster: 'samepins', user: 'samepins' } }],
      users: [
        {
          name: 'samepins',
          user: { 'client-certificate-data': keys.certificate, 'client-key-data': keys.key },
        },
      ],
    });
  });

  it('refuses a missing key, two of them, or something that is no key', () => {
    const broken = [
      '',
      answer({ ...keys, key: '' }),
      answer(keys, `    client-key-data: ${keys.key}\r\n`),
      answer({ ...keys, ca: '"x", "exec": {}' }),
      answer({ ...keys, ca: Buffer.from('not a key').toString('base64') }),
    ];

    for (const text of broken) expect(() => makeKubeconfig(text)).toThrow('-data');
  });
});
