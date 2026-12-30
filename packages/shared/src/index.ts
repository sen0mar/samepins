// Zod schemas, types, constants and pure helpers shared by every app (route contracts in src/contracts).
import './zod-config';

export {
  DISPLAY_NAME_MAX,
  PASSWORD_LENGTH,
  RESET_LINK_MINUTES,
  VERIFICATION_CODE,
} from './constants/accounts';
export { ERROR_CODES, type ErrorCode } from './constants/error-codes';
export { DEFAULT_LANGUAGE, LANGUAGES, languageSchema, type Language } from './constants/languages';
export { LEGAL_TEXT_KINDS, type LegalTextKind } from './constants/legal-texts';
export { CACHED_PAGE_PATHS } from './constants/page-paths';
export { USER_ROLES, type UserRole } from './constants/people';
export * from './contracts';
export { localizedPath } from './localized-path';
export { problemSchema, type Problem } from './schemas/problem';
