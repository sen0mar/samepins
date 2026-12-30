import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { CodeInput } from './code-input';

function Example() {
  const [code, setCode] = useState('');

  return <CodeInput aria-label="Code" digits={6} value={code} onChange={setCode} />;
}

describe('CodeInput', () => {
  it('takes digits only, and no more than there are boxes', async () => {
    render(<Example />);

    await userEvent.type(screen.getByLabelText('Code'), '12a3 45678');

    expect(screen.getByLabelText('Code')).toHaveValue('123456');
  });

  it('takes a pasted code, also with a space in it', async () => {
    const { container } = render(<Example />);

    await userEvent.click(screen.getByLabelText('Code'));
    await userEvent.paste('482 913');

    expect(screen.getByLabelText('Code')).toHaveValue('482913');
    expect(await axe(container)).toHaveNoViolations();
  });
});
