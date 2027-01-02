import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { createEcbRates } from './ecb-rates';

const FILE = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';

// As the bank writes it, shortened.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01">
	<gesmes:subject>Reference rates</gesmes:subject>
	<Cube>
		<Cube time='2026-12-31'>
			<Cube currency='USD' rate='1.0585'/>
			<Cube currency='JPY' rate='172.11'/>
		</Cube>
	</Cube>
</gesmes:Envelope>`;

const bank = setupServer();
const ecb = createEcbRates();

beforeAll(() => {
  bank.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  bank.resetHandlers();
});
afterAll(() => {
  bank.close();
});

it('reads the rates and their day', async () => {
  bank.use(http.get(FILE, () => HttpResponse.text(XML)));

  await expect(ecb.newest()).resolves.toEqual({
    date: '2026-12-31',
    rates: [
      { currency: 'USD', perEur: 1.0585 },
      { currency: 'JPY', perEur: 172.11 },
    ],
  });
});

it.each([
  ['an error', () => new HttpResponse('oops', { status: 503 }), /answered 503/],
  ['another page', () => HttpResponse.text('<html>Maintenance</html>'), /no rates/],
])('fails when the bank sends %s', async (_what, answer, message) => {
  bank.use(http.get(FILE, answer));

  await expect(ecb.newest()).rejects.toThrow(message);
});
