import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { switchLambdas } from './switch-lambda.mjs';

describe('switchLambdas', () => {
  it('makes the released versions live', () => {
    const { commands, run } = fakeShell();

    expect(switchLambdas({ tiles: '12', photo: '3' }, run)).toContain('version 12 is live');
    expect(commands).toEqual([
      'aws lambda update-alias --function-name samepins-map-tiles --name live --function-version 12',
      'aws lambda update-alias --function-name samepins-photo-processor --name live --function-version 3',
    ]);
  });

  it('leaves alone a Lambda that the release is older than', () => {
    const { commands, run } = fakeShell();

    switchLambdas({ tiles: '12' }, run);
    expect(commands).toHaveLength(1);

    switchLambdas({}, run);
    expect(commands).toHaveLength(1);
  });
});
