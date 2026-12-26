// Zod schemas, types, constants and pure helpers shared by every app (route contracts in src/contracts).
import './zod-config';

export { ERROR_CODES, type ErrorCode } from './constants/error-codes';
export { DEFAULT_LANGUAGE, LANGUAGES, languageSchema, type Language } from './constants/languages';
export { CACHED_PAGE_PATHS } from './constants/page-paths';
export * from './contracts';
export { problemSchema, type Problem } from './schemas/problem';
