import { describe, expect, it } from 'vitest';
import { readPrivateValues } from './private-values.mjs';

const env = { TF_VAR_alert_email: 'a@example.com', TF_VAR_budget_alert_email: 'b@example.com' };

describe('readPrivateValues', () => {
  it('answers both settings, so that they can be hidden', () => {
    expect(readPrivateValues(env)).toEqual(['a@example.com', 'b@example.com']);
  });

  it('stops when one is missing or empty, and names it without any value', () => {
    expect(() => readPrivateValues({ ...env, TF_VAR_alert_email: '' })).toThrow(
      /^missing: TF_VAR_alert_email$/,
    );
    expect(() => readPrivateValues({})).toThrow('TF_VAR_alert_email, TF_VAR_budget_alert_email');
  });
});
