// Zod schemas, types, constants and pure helpers shared by every app (route contracts in src/contracts).
import './zod-config';

export {
  ACCOUNT_MIN_AGE,
  DISPLAY_NAME_MAX,
  PASSWORD_LENGTH,
  RESET_LINK_MINUTES,
  SELLER_MIN_AGE,
  VERIFICATION_CODE,
} from './constants/accounts';
export { EU_COUNTRIES } from './constants/countries';
export { CURRENCIES, type Currency } from './constants/currencies';
export { ERROR_CODES, type ErrorCode } from './constants/error-codes';
export {
  GUIDE_CODE,
  GUIDE_LIMITS,
  GUIDE_PRICE_CENTS,
  GUIDE_STATUSES,
  STOP_CATEGORIES,
  TRAVEL_STYLES,
  VERSION_STATES,
  type GuideStatus,
  type StopCategory,
  type TravelStyle,
} from './constants/guides';
export { DEFAULT_LANGUAGE, LANGUAGES, languageSchema, type Language } from './constants/languages';
export { LEGAL_TEXT_KINDS, type LegalTextKind } from './constants/legal-texts';
export { MAP_ASSETS, MAP_TILES, MAP_VERSION } from './constants/map';
export { CACHED_PAGE_PATHS } from './constants/page-paths';
export { PHOTO_PURPOSES, PHOTO_STATUSES } from './constants/photos';
export { USER_ROLES, type UserRole } from './constants/people';
export {
  ONBOARDING_STATUSES,
  SELLER_COUNTRIES,
  SELLER_TYPES,
  type OnboardingStatus,
  type SellerCountry,
  type SellerType,
} from './constants/sellers';
export * from './contracts';
export { localizedPath } from './localized-path';
export { slugOf } from './slug';
export { problemSchema, type Problem } from './schemas/problem';
