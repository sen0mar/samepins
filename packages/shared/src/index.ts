// Zod schemas, types, constants and pure helpers shared by every app (route contracts in src/contracts).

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
export { EMAIL_LOG_STATUSES, LOGGED_EMAILS, type LoggedEmail } from './constants/emails';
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
export { DEFAULT_LANGUAGE, LANGUAGES, type Language } from './constants/languages';
export { LEGAL_TEXT_KINDS, type LegalTextKind } from './constants/legal-texts';
export { MAP_ASSETS, MAP_TILES, MAP_VERSION } from './constants/map';
export { OPERATOR } from './constants/operator';
export { CACHED_PAGE_PATHS } from './constants/page-paths';
export {
  BLUR_DATA_MAX,
  DEMO_PHOTOS_MAX,
  PHOTO_CONTENT_TYPES,
  PHOTO_FILES,
  PHOTO_IDS_MAX,
  PHOTO_MAX_BYTES,
  PHOTO_PURPOSES,
  PHOTO_STATUSES,
  photoKey,
  photoOriginalKey,
  GPS_HOURS,
  type PhotoContentType,
  type PhotoFile,
} from './constants/photos';
export {
  OWNED_STATUSES,
  PURCHASE_STATUSES,
  VAT_SCHEMES,
  type PurchaseStatus,
  type VatScheme,
} from './constants/purchases';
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
export { decimalsOf, toEurCents } from './money/currency';
export {
  COMMISSION_RATE_BP,
  computeSaleSplit,
  type SaleSplit,
  type SaleTerms,
} from './money/sale-split';
export { guidePath, readerPath, slugOf } from './slug';
export { countrySchema } from './schemas/country';
export { languageSchema } from './schemas/language';
export { locationSchema } from './schemas/location';
export { photoReadySchema, type PhotoReady } from './schemas/photo-ready';
export { problemSchema, type Problem } from './schemas/problem';
