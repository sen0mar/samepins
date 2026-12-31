import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { switchLambda } from './switch-lambda.mjs';

describe('switchLambda', () => {
  it('makes the released version live', () => {
    const { commands, run } = fakeShell();

    expect(switchLambda({ tiles: '12' }, run)).toContain('version 12 is live');
    expect(commands).toEqual([
      'aws lambda update-alias --function-name samepins-map-tiles --name live --function-version 12',
    ]);
  });

  it('leaves it as it is after a rollback to a release from before the Lambda', () => {
    const { commands, run } = fakeShell();

    switchLambda({}, run);

    expect(commands).toEqual([]);
  });
});
