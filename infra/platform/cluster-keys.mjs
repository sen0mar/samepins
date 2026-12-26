#!/usr/bin/env node
// Makes the file kubectl uses on the laptop from what the server answered (connect.sh). Such a file
// can name a command that kubectl runs, so a server in the wrong hands could run one here, next to
// the AdminRole sign-in. So only three keys are taken from it, and we write everything else.
// Run: <the server's answer> | node infra/platform/cluster-keys.mjs
import { readFileSync } from 'node:fs';

const NAME = 'samepins';

/** Where connect.sh opens the way to the cluster. */
const SERVER = 'https://127.0.0.1:6443';

function readKey(answer, name) {
  const found = [...answer.matchAll(new RegExp(`^ *${name}: ([A-Za-z0-9+/]+=*)\\r?$`, 'gm'))];
  const value = found[0]?.[1] ?? '';
  const isKey = Buffer.from(value, 'base64').toString('latin1').startsWith('-----BEGIN ');

  if (found.length !== 1 || !isKey) throw new Error(`the server's answer has no usable ${name}`);

  return value;
}

/** JSON, which kubectl reads like YAML. */
export function makeKubeconfig(answer) {
  const key = (name) => ({ [name]: readKey(answer, name) });

  return JSON.stringify({
    apiVersion: 'v1',
    kind: 'Config',
    'current-context': NAME,
    clusters: [{ name: NAME, cluster: { server: SERVER, ...key('certificate-authority-data') } }],
    contexts: [{ name: NAME, context: { cluster: NAME, user: NAME } }],
    users: [{ name: NAME, user: { ...key('client-certificate-data'), ...key('client-key-data') } }],
  });
}

if (import.meta.main) {
  try {
    console.info(makeKubeconfig(readFileSync(0, 'utf8')));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
