// The one file a release PR changes: which commit runs in prod, and its images. Flux reads it as a
// ConfigMap (docs/infra/ci-cd.md "Release PR").
export const RELEASE_FILE = 'deploy/releases/prod.yaml';

const COMMIT = /^[0-9a-f]{40}$/;

/** `<commit>`, or `<commit>-<run>` for a rebuild, then the digest: the exact image. */
const IMAGE_TAG = /^([0-9a-f]{40})(-\d+)?@sha256:[0-9a-f]{64}$/;

export function formatRelease({ commit, api, web }) {
  return `# What runs in prod. The release bot writes this file (scripts/release/propose-release.mjs):
# merging its PR deploys the app, reverting that PR rolls it back. Don't edit it by hand.
apiVersion: v1
kind: ConfigMap
metadata:
  name: release
  namespace: flux-system
data:
  RELEASE_COMMIT: ${commit}
  API_IMAGE_TAG: ${api}
  WEB_IMAGE_TAG: ${web}
`;
}

export function readRelease() {
  throw new Error('not implemented');
}

/** Reads a release file, and refuses one that isn't exactly what the bot would have written. */
export function parseRelease(text) {
  const read = (key) => new RegExp(`^  ${key}: (.*)$`, 'm').exec(text)?.[1] ?? '';

  const release = {
    commit: read('RELEASE_COMMIT'),
    api: read('API_IMAGE_TAG'),
    web: read('WEB_IMAGE_TAG'),
  };

  if (!COMMIT.test(release.commit)) throw new Error('RELEASE_COMMIT is not a full commit ID');

  for (const app of ['api', 'web']) {
    if (IMAGE_TAG.exec(release[app])?.[1] !== release.commit)
      throw new Error(`the ${app} image is not a build of RELEASE_COMMIT, with its digest`);
  }

  if (formatRelease(release) !== text) throw new Error('the file holds more than a release');

  return release;
}
