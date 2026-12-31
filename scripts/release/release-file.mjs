// The one file a release PR changes: which commit runs in prod, and its images. Flux applies it as
// it is (deploy/flux/pieces/release.yaml), and takes everything else about the app from that commit
// (docs/infra/ci-cd.md "Release PR"). After a change of this format, a rollback to a file in the old
// one fails its check.
export const RELEASE_FILE = 'deploy/releases/prod.yaml';

const COMMIT = /^[0-9a-f]{40}$/;

/** `<commit>`, or `<commit>-<run>` for a rebuild, then the digest: the exact image. */
const IMAGE_TAG = /^([0-9a-f]{40})(-\d+)?@sha256:[0-9a-f]{64}$/;

/** AWS numbers the versions of a Lambda. */
const LAMBDA_VERSION = /^\d+$/;

/**
 * `tiles`: the version of the map's Lambda. Releases from before it existed have none, and stay
 * valid: a rollback may go back to one.
 */
export function formatRelease({ commit, api, web, tiles }) {
  return `# What runs in prod. The release bot writes this file (scripts/release/propose-release.mjs):
# merging its PR deploys the app, reverting that PR rolls it back. Don't edit it by hand.

# The released commit. Flux refuses one that isn't on main. Each commit has its own name, so an old
# chart never meets new images.
apiVersion: source.toolkit.fluxcd.io/v1
kind: GitRepository
metadata:
  name: release-${commit}
  namespace: flux-system
spec:
  url: https://github.com/sen0mar/samepins
  ref:
    branch: main
    commit: ${commit}
  interval: 1h
  ignore: |
    /*
    !/deploy
---
# The app, as that commit describes it (deploy/app/), with the images built from it.
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata:
  name: app
  namespace: flux-system
  annotations:
    # The app keeps running if this file disappears.
    kustomize.toolkit.fluxcd.io/prune: disabled
spec:
  dependsOn:
    - name: traefik
    - name: secret-store
    - name: database
  sourceRef:
    kind: GitRepository
    name: release-${commit}
  path: ./deploy/app
  postBuild:
    substitute:
      RELEASE_COMMIT: ${commit}
      API_IMAGE_TAG: ${api}
      WEB_IMAGE_TAG: ${web}
${tiles ? `      # Not for Flux: release.yml moves the Lambda's \`live\` to this version.\n      TILES_LAMBDA_VERSION: '${tiles}'\n` : ''}  interval: 10m
  retryInterval: 1m
  timeout: 20m
  prune: true
  deletionPolicy: Orphan
  wait: true
`;
}

/** The release in a file, whatever else it holds. */
export function readRelease(text) {
  const read = (key) => new RegExp(`^ +${key}: '?(.*?)'?$`, 'm').exec(text)?.[1] ?? '';
  const tiles = read('TILES_LAMBDA_VERSION');

  const release = {
    commit: read('RELEASE_COMMIT'),
    api: read('API_IMAGE_TAG'),
    web: read('WEB_IMAGE_TAG'),
    ...(tiles && { tiles }),
  };

  if (!COMMIT.test(release.commit)) throw new Error('RELEASE_COMMIT is not a full commit ID');

  for (const app of ['api', 'web']) {
    if (IMAGE_TAG.exec(release[app])?.[1] !== release.commit)
      throw new Error(`the ${app} image is not a build of RELEASE_COMMIT, with its digest`);
  }

  if (tiles && !LAMBDA_VERSION.test(tiles))
    throw new Error('TILES_LAMBDA_VERSION is not the number of a version');

  return release;
}

/** Reads a release file, and refuses one that isn't exactly what the bot would have written. */
export function parseRelease(text) {
  const release = readRelease(text);

  if (formatRelease(release) !== text) throw new Error('the file holds more than a release');

  return release;
}
