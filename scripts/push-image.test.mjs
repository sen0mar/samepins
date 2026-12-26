import { describe, expect, it } from 'vitest';
import { pushImage } from './push-image.mjs';

const REPOSITORY = 'registry.example/samepins/web';
const DIGEST = 'sha256:abc';

const input = { repository: REPOSITORY, tag: 'c0ffee', archive: 'image.tar', sbom: 'sbom.json' };

const refusal = (stderr) => Object.assign(new Error('Command failed'), { stderr });

/** Records every command. `lookup` answers "which image has this tag?". */
const fakeShell = (lookup) => {
  const commands = [];

  const run = (command, args) => {
    commands.push([command, ...args].join(' '));

    if (args[0] !== 'digest') return '';

    return args[1] === '--tarball' ? DIGEST : lookup();
  };

  return { commands, run };
};

const notFound = () => {
  throw refusal('Error: GET https://registry.example: MANIFEST_UNKNOWN: Requested image not found');
};

describe('pushImage', () => {
  it('signs the image and attaches its SBOM before giving it its tag', () => {
    const { commands, run } = fakeShell(notFound);
    const image = `${REPOSITORY}@${DIGEST}`;

    expect(pushImage(input, run)).toBe(DIGEST);

    expect(commands).toEqual([
      `crane digest ${REPOSITORY}:c0ffee`,
      'crane digest --tarball image.tar',
      `crane push image.tar ${image}`,
      `cosign sign --yes ${image}`,
      `cosign attest --yes --type spdxjson --predicate sbom.json ${image}`,
      `crane tag ${image} c0ffee`,
    ]);
  });

  it('keeps an image that already has the tag: it is complete', () => {
    const { commands, run } = fakeShell(() => 'sha256:earlier');

    expect(pushImage(input, run)).toBe('sha256:earlier');
    expect(commands).toEqual([`crane digest ${REPOSITORY}:c0ffee`]);
  });

  it("stops when the registry can't answer, instead of taking that for a missing image", () => {
    const { commands, run } = fakeShell(() => {
      throw refusal('Error: GET https://registry.example: DENIED: not authorized');
    });

    expect(() => pushImage(input, run)).toThrow('Command failed');
    expect(commands).toHaveLength(1);
  });
});
