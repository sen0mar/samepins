import type { Db } from '@samepins/db';
import type { EmailContent } from '@samepins/emails';
import type { VatScheme } from '@samepins/shared';
import { Scalar } from '@scalar/express-api-reference';
import express, { Router, type Express } from 'express';
import type { LeakedPasswords } from './integrations/pwned-passwords';
import type { LinkSigner } from './integrations/cloudfront';
import type { PhotoStorage } from './integrations/photos';
import type { PlaceSearch } from './integrations/photon';
import type { StripeMode, StripeModes } from './integrations/stripe';
import type { BotCheck } from './integrations/turnstile';
import { createAuth } from './modules/auth';
import { checkoutRoutes, createCheckoutService, createViewerService } from './modules/checkout';
import { createFx, fxRoutes } from './modules/fx';
import {
  createEditor,
  createGuideContents,
  createGuidePreviews,
  editorRoutes,
  guidePreviewRoutes,
} from './modules/guides';
import { healthRoutes, probeRouter, type HealthService } from './modules/health';
import { createLegal, legalRoutes } from './modules/legal';
import {
  createNotify,
  type AuthEmail,
  type SendJob,
  type WaitingEmail,
} from './modules/notifications';
import {
  createPhotoLinks,
  type PhotoLinks,
  createPhotos,
  photosInUse,
  photosRoutes,
  type Photos,
} from './modules/photos';
import { createPlaces, placesRoutes } from './modules/places';
import { createProfiles, profilesRoutes } from './modules/profiles';
import {
  createLibrary,
  createPurchaseNotes,
  createPurchases,
  libraryRoutes,
  purchasesRoutes,
} from './modules/purchases';
import { createSellers, sellersRoutes } from './modules/sellers';
import { createWebhooks, webhooksRouter } from './modules/webhooks';
import { mountRoutes, type ImplementedRoute } from './shared/contract';
import { notFound, problemHandler, type ProblemHandlerDeps } from './shared/errors';
import { buildOpenApiDocument } from './shared/openapi';
import { createRateLimiter, type RateLimiter } from './shared/rate-limit';
import { requestLogger } from './shared/request-logger';
import { onlyFromOurSite } from './shared/same-site';

export interface AppDeps extends ProblemHandlerDeps {
  health: HealthService;
  db: Db;
  /** Where our pages are, e.g. `https://samepins.com`. */
  siteUrl: string;
  secrets: { auth: string; ipHmac: string };
  botCheck: BotCheck;
  leakedPasswords: LeakedPasswords;
  sendEmail: (email: AuthEmail) => Promise<void>;
  /** Leaves work for later, in the transaction it belongs to. */
  sendJob: SendJob;
  stripe: StripeModes;
  /** What ordinary accounts sell with (docs/backend/stripe.md "Setup"). */
  sellerMode: StripeMode;
  vatScheme: VatScheme;
  /** Signs the links to photos. Undefined on a laptop, where nobody checks them. */
  signLink?: LinkSigner | undefined;
  /** Undefined where photos can't be sent. */
  photoStorage?: PhotoStorage | undefined;
  placeSearch: PlaceSearch;
  /** Where everyone is on a laptop, which has no CloudFront. */
  devViewerCountry?: string | undefined;
}

export interface BuiltApp {
  app: Express;
  opsApp: Express;
  /** Waits for the work that goes on after an answer. */
  settled: () => Promise<void>;
  /** Writes down what the photo Lambda says. */
  readPhotoResult: Photos['readResult'];
  /** What an email of `email_log` says, when it is time to send it. */
  contentOf: (email: WaitingEmail) => Promise<EmailContent>;
}

/**
 * The composition root (docs/backend/modules.md): builds both Express apps from their
 * dependencies, without listening, so tests drive them with Supertest.
 * `app` serves port 3000 (public, through Traefik); `opsApp` serves 9464 (probes, cluster only).
 */
export function createApp(deps: AppDeps): BuiltApp {
  const { logger, health, reportError, siteUrl } = deps;
  const { routes, webhooks, ...work } = buildRoutes(deps);

  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger(logger));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(webhooks);
  app.use('/api', onlyFromOurSite(siteUrl));
  app.use(express.json({ limit: '100kb' }));
  app.use(routes);

  app.get('/api/docs/openapi.json', (_req, res) => {
    res.json(buildOpenApiDocument());
  });
  app.use('/api/docs', Scalar({ url: '/api/docs/openapi.json' }));

  app.use(notFound);
  app.use(problemHandler({ logger, reportError }));

  const opsApp = express();
  opsApp.disable('x-powered-by');
  opsApp.use(probeRouter(health));

  return { app, opsApp, ...work };
}

/** The modules, each given what it needs. */
function buildRoutes({ db, secrets, health, ...deps }: AppDeps) {
  const limiter = createRateLimiter({ db, hmacKey: secrets.ipHmac });
  const legal = createLegal(db);
  const profiles = createProfiles(db);
  const auth = createAuth({ ...deps, db, secret: secrets.auth, limiter, legal, profiles });
  const sellers = createSellers({ ...deps, db, legal });
  const photoLinks = createPhotoLinks(deps);
  const photos = createPhotos({ ...deps, db, limiter, photoLinks });
  const guides = createGuidePreviews({ db, sellers, photoLinks });
  const library = createLibrary({ db, sellers, contents: createGuideContents({ db, photoLinks }) });
  const notes = createPurchaseNotes({ hmacKey: secrets.ipHmac });
  const notify = createNotify({ ...deps, db });
  const purchases = createPurchases({ ...deps, db, notes, notify });
  const viewers = createViewerService({ ...deps, guides, sellers, profiles, purchases, legal });
  const checkout = createCheckoutService({
    ...deps,
    viewers,
    purchases,
    notes,
    profiles,
    legal,
    limiter,
  });

  const routes = Router();
  mountRoutes(
    routes,
    [
      ...healthRoutes(health),
      ...auth.routes,
      ...profilesRoutes(profiles),
      ...legalRoutes(legal),
      ...sellersRoutes(sellers),
      ...guidePreviewRoutes(guides),
      ...checkoutRoutes({ viewers, checkout }),
      ...purchasesRoutes(purchases),
      ...libraryRoutes(library),
      ...photosRoutes(photos),
      ...buildEditor({ ...deps, db, limiter, photoLinks }),
    ],
    auth.authenticate,
  );

  const webhooks = webhooksRouter(createWebhooks({ ...deps, db, sellers, purchases }));

  // The receipt is the only email in the log so far.
  const contentOf = ({ purchaseId, language }: WaitingEmail) =>
    purchases.receiptOf(purchaseId, language);

  return {
    routes,
    webhooks,
    settled: auth.settled,
    contentOf,
    readPhotoResult: photos.readResult,
  };
}

interface EditorParts extends Pick<AppDeps, 'db' | 'placeSearch'> {
  limiter: RateLimiter;
  photoLinks: PhotoLinks;
}

/** What a seller makes a guide with. */
function buildEditor({ db, placeSearch, limiter, photoLinks }: EditorParts): ImplementedRoute[] {
  const fx = createFx(db);

  return [
    ...editorRoutes(createEditor({ db, photos: photosInUse, photoLinks, toEuros: fx.inEuros })),
    ...fxRoutes(fx),
    ...placesRoutes(createPlaces({ placeSearch, limiter })),
  ];
}
