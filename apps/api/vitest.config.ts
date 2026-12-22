import base from '@samepins/config/vitest';
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vitest/config';

// The same migrated template database as packages/db's own tests.
export default mergeConfig(base, {
  test: {
    globalSetup: [fileURLToPath(import.meta.resolve('@samepins/db/test-setup'))],
  },
});
