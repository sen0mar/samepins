import {
  changePassword,
  getSignInMethods,
  giveSignUpConsent,
  requestPasswordReset,
  resetPassword,
  sendVerificationCode,
  signIn,
  signOut,
  signUp,
  verifyEmail,
} from './auth';
import { getGuideViewer, getPurchase, startCheckout } from './checkout';
import {
  addDay,
  addStop,
  changeDay,
  changeDraft,
  changeStop,
  createGuide,
  deleteDay,
  deleteStop,
  discardDraft,
  getGuideEditor,
  listOwnGuides,
  orderDays,
  setGuidePrice,
  setPreviewStops,
  setStopPhotos,
  startDraft,
} from './editor';
import { getExchangeRates } from './fx';
import { getGuidePreview } from './guides';
import { getHealth } from './health';
import { getLegalText } from './legal';
import { getLibrary, getLibraryGuide } from './library';
import { createPhotoUpload, deletePhoto, getPhotos } from './photos';
import { searchPlaces } from './places';
import { getMe, setBirthDate } from './profiles';
import { createOnboardingLink, getSeller, startSelling } from './sellers';

export * from './auth';
export * from './checkout';
export { defineContract, type HttpMethod, type RouteAuth, type RouteContract } from './contract';
export * from './editor';
export * from './fx';
export * from './guides';
export { getHealth } from './health';
export { getLegalText, type LegalText } from './legal';
export * from './library';
export * from './photos';
export * from './places';
export { getMe, setBirthDate, type Me } from './profiles';
export * from './sellers';

/** Every route contract: the OpenAPI document and the web's API client know only these. */
export const allContracts = [
  getHealth,
  giveSignUpConsent,
  signUp,
  sendVerificationCode,
  verifyEmail,
  signIn,
  signOut,
  requestPasswordReset,
  resetPassword,
  changePassword,
  getMe,
  setBirthDate,
  getSignInMethods,
  getLegalText,
  getSeller,
  startSelling,
  createOnboardingLink,
  getGuidePreview,
  getGuideViewer,
  startCheckout,
  getPurchase,
  getLibrary,
  getLibraryGuide,
  createPhotoUpload,
  getPhotos,
  deletePhoto,
  listOwnGuides,
  createGuide,
  getGuideEditor,
  startDraft,
  discardDraft,
  changeDraft,
  setGuidePrice,
  addDay,
  orderDays,
  changeDay,
  deleteDay,
  addStop,
  changeStop,
  deleteStop,
  setStopPhotos,
  setPreviewStops,
  searchPlaces,
  getExchangeRates,
];

export type ApiContract = (typeof allContracts)[number];
