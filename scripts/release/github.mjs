// The few GitHub calls the release bot makes. Commits go through the API, not `git push`: GitHub
// signs them for the bot, and the bot's branch moves to its new commit in one step.
import { RELEASE_FILE, readRelease } from './release-file.mjs';

const RELEASE_BRANCH = 'release/prod';

/** The status Flux puts on a released commit that failed (deploy/alerts/failed-release.yaml). */
const RELEASE_STATUS = 'flux/release';

/** `get` answers null when the thing doesn't exist; every other refusal throws. */
function apiClient({ repository, token, fetch }) {
  const call = async (method, path, body) => {
    const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
      },
      ...(body && { body: JSON.stringify(body) }),
    });

    if (method === 'GET' && response.status === 404) return null;
    if (!response.ok)
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);

    return response.json();
  };

  return {
    get: (path) => call('GET', path),
    post: (path, body) => call('POST', path, body),
    patch: (path, body) => call('PATCH', path, body),
  };
}

/** `branch`: the bot's own branch, with at most one open PR. */
export function githubRepository({
  repository,
  token,
  branch = RELEASE_BRANCH,
  fetch = globalThis.fetch,
}) {
  const api = apiClient({ repository, token, fetch });
  const [owner] = repository.split('/');

  return {
    async readRelease(ref) {
      const file = await api.get(`contents/${RELEASE_FILE}?ref=${encodeURIComponent(ref)}`);

      return file && readRelease(Buffer.from(file.content, 'base64').toString('utf8'));
    },

    async findOpenPull() {
      const head = encodeURIComponent(`${owner}:${branch}`);
      const pulls = await api.get(`pulls?state=open&base=main&head=${head}`);

      return pulls[0] ?? null;
    },

    async isOlder(commit, than) {
      const { status } = await api.get(`compare/${than}...${commit}`);

      return status === 'behind';
    },

    /** Whether a release of this commit ever failed, even if it worked later. */
    async hasFailed(commit) {
      const statuses = await api.get(`commits/${commit}/statuses?per_page=100`);

      return statuses.some(
        ({ context, state }) => context === RELEASE_STATUS && state === 'failure',
      );
    },

    /** One commit on top of today's `main` that changes only the release file. */
    async commitRelease(content, message) {
      const main = (await api.get('git/ref/heads/main')).object.sha;
      const { tree: mainTree } = await api.get(`git/commits/${main}`);

      const tree = await api.post('git/trees', {
        base_tree: mainTree.sha,
        tree: [{ path: RELEASE_FILE, mode: '100644', type: 'blob', content }],
      });
      const commit = await api.post('git/commits', { message, tree: tree.sha, parents: [main] });

      return commit.sha;
    },

    async moveBranch(sha) {
      const exists = await api.get(`git/ref/heads/${branch}`);

      if (exists) await api.patch(`git/refs/heads/${branch}`, { sha, force: true });
      else await api.post('git/refs', { ref: `refs/heads/${branch}`, sha });
    },

    savePull(open, { title, body }) {
      return open
        ? api.patch(`pulls/${open.number}`, { title, body })
        : api.post('pulls', { title, body, head: branch, base: 'main' });
    },
  };
}
