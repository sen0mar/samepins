import base from '@samepins/config/vitest';
import { mergeConfig } from 'vitest/config';

export default mergeConfig(base, {
  test: {
    globalSetup: ['./test/global-setup.ts'],
  },
});
