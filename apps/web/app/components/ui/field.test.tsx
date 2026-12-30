import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Field } from './field';
import { Input } from './input';

describe('Field', () => {
  it('ties the label, the hint and the error to the input', async () => {
    const { container } = render(
      <Field id="email" label="Email" hint="Only for signing in" error="Enter an email">
        {(control) => <Input {...control} />}
      </Field>,
    );

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAccessibleDescription('Only for signing in Enter an email');
    expect(input).toBeInvalid();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is valid without an error', () => {
    render(
      <Field id="email" label="Email">
        {(control) => <Input {...control} />}
      </Field>,
    );

    expect(screen.getByLabelText('Email')).toBeValid();
  });
});
