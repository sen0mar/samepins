// Test data builders, fakes and the Testcontainers setup shared by every package's tests.
export { startFakeAws, type FakeAws, type FakeAwsRequest } from './aws/fake-aws';
export { LOCAL_KEYS, startQueues, startStorage, type LocalService } from './aws/local-services';
export { captureLines, type CapturedLines } from './captured-lines';
export { startOwnPostgres, type OwnPostgres } from './database/own-postgres';
export { templateDatabaseSetup, type TemplateContext } from './database/template-database';
export { createTestDatabase, type TestDatabase } from './database/test-database';
export { useTestDatabase } from './database/use-test-database';
export { testServer, type TestServer } from './database/test-server';
export { startFakeSentry, type FakeSentry } from './sentry/fake-sentry';
export {
  fakeSignUpServices,
  LEAKED_PASSWORD,
  ROBOT_TOKEN,
  type CapturedEmail,
  type FakeSignUpServices,
} from './sign-up/fake-services';
export { fakeStripe, ONBOARDED, PAID_CHECKOUT, type FakeStripe } from './stripe/fake-stripe';
