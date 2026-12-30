import { expect, it } from 'vitest';
import { createConsoleSender } from './console-sender';

it('shows the email as text, so a developer can read the code', async () => {
  const printed: string[] = [];
  const sender = createConsoleSender((text) => printed.push(text));

  await sender.send({
    to: 'ana@example.com',
    subject: 'Your code',
    html: '<p>123456</p>',
    text: 'Your code is 123456',
  });

  expect(printed.join('\n')).toContain('ana@example.com');
  expect(printed.join('\n')).toContain('Your code is 123456');
  expect(printed.join('\n')).not.toContain('<p>');
});
