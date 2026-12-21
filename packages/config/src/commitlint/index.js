// @ts-check
import { RuleConfigSeverity } from '@commitlint/types';

/**
 * Commit message rules (CLAUDE.md "How to work"): Conventional Commits title
 * `type(scope): what changed`, at most 72 characters, then a blank line and a short body.
 * Release notes are generated from these titles (docs/infra/ci-cd.md "Versions and image retention").
 * @type {import('@commitlint/types').UserConfig}
 */
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [RuleConfigSeverity.Error, 'always', 72],
    'body-empty': [RuleConfigSeverity.Error, 'never'],
    'body-leading-blank': [RuleConfigSeverity.Error, 'always'],
  },
};

export default config;
