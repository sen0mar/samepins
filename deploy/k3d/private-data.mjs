// Made-up private data for deploy/k3d/check-monitoring.sh. In the cluster it is logged; with
// `secrets` it prints what must be gone afterwards, with `kept` what must still be there.
const secrets = [
  '203.0.113.77',
  '2001:db8:85a3::8a2e:370:7334',
  'marie.dupont+trips@example.com',
  'jean%40example.org',
  'anna.rossi%2Btrips%40example.com',
  '48.858370, 2.294481',
  '"lat":48.8583',
  '"longitude": -2.2944',
  'postgres://owner:hunter2@db',
  // A database error of Drizzle, with the values that were sent.
  String.raw`params: Rue Exemple 5,say \"hi\",Lyon`,
  // Split, or the secrets scan takes them for real ones.
  ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0In0', 'c2lnbmF0dXJl'].join('.'),
  ['sk', 'live', 'madeup0123456789'].join('_'),
  ['whsec', 'madeup0123456789'].join('_'),
  `Bearer ${'madeup-token-0123456789'}`,
];

const kept = ['"requestId":"0193-abc"', '12:34:56', 'version 1.22.0', 'took 48.858370 ms'];

const [what] = process.argv.slice(1);

if (what === 'secrets') console.log(secrets.join('\n'));
else if (what === 'kept') console.log(kept.join('\n'));
else {
  for (const secret of secrets) console.log(`before ${secret} after`);
  for (const text of kept) console.log(`before ${text} after`);
  console.log('last line');
  setInterval(() => undefined, 60_000);
}
