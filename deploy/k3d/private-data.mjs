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
  // Split, or the secrets scan takes them for real ones.
  ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0In0', 'c2lnbmF0dXJl'].join('.'),
  ['sk', 'live', 'madeup0123456789'].join('_'),
  ['whsec', 'madeup0123456789'].join('_'),
  `Bearer ${'madeup-token-0123456789'}`,
];

// A failed query as our API logs it (pino and Drizzle): the values are in it several times.
const failedQuery = `Failed query: insert into t values ($1,$2)\nparams: made-up-session,"Via" Esempio 9`;
const apiError = JSON.stringify({
  level: 50,
  err: {
    type: 'DrizzleQueryError',
    message: `${failedQuery}: null value violates not-null constraint`,
    stack: `Error: ${failedQuery}\n    at PgSession.run (session.js:12:3)\ncaused by: error: null value`,
    query: 'insert into t values ($1,$2)',
    params: ['made-up-session', '"Via" Esempio 9', ['made-up-tag']],
    detail: 'Failing row contains ("Via" Esempio 9, null).',
    where: 'COPY t, line 1: "Via Esempio 9"',
  },
  msg: 'request failed',
});

// What must stay of that error, and of plain lines.
const keptOfError = [
  'insert into t values ($1,$2)',
  'at PgSession.run (session.js:12:3)',
  '"msg":"request failed"',
];

const kept = ['"requestId":"0193-abc"', '12:34:56', 'version 1.22.0', 'took 48.858370 ms'];

const [what] = process.argv.slice(1);

if (what === 'secrets')
  console.log([...secrets, 'made-up-session', 'Esempio', 'made-up-tag', 'Failing row'].join('\n'));
else if (what === 'kept') console.log([...keptOfError, ...kept].join('\n'));
else {
  for (const secret of secrets) console.log(`before ${secret} after`);
  for (const text of kept) console.log(`before ${text} after`);
  console.log(apiError);
  console.log('last line');
  setInterval(() => undefined, 60_000);
}
