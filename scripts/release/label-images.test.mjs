import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { labelImages } from './label-images.mjs';

const commit = 'a1b2c3d'.padEnd(40, '0');
const manifests = { api: '{"api":1}', web: '{"web":1}' };
const digestOf = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;

const release = {
  commit,
  api: `${commit}@${digestOf(manifests.api)}`,
  web: `${commit}-123@${digestOf(manifests.web)}`,
};
const input = { release, today: new Date('2027-01-15T23:30:00Z') };

const option = (args, name) => args[args.indexOf(name) + 1];

/** A small ECR: `images` maps `<app> <tag or digest>` to the image's tags, or to null if it is gone. */
const fakeEcr = (images = {}) => {
  const labelled = [];

  const run = (command, args) => {
    const app = option(args, '--repository-name').replace('samepins/', '');

    if (args[1] === 'describe-images') {
      const id = option(args, '--image-ids').split('=')[1];
      const known = images[`${app} ${id}`];
      const tags = known === undefined && id.startsWith('sha256:') ? [commit] : known;
      if (!tags) throw Object.assign(new Error('failed'), { stderr: 'ImageNotFoundException' });

      return JSON.stringify({ imageDetails: [{ imageTags: tags }] });
    }

    if (args[1] === 'batch-get-image') {
      if (!args.includes('--accepted-media-types')) throw new Error('ECR would choose the format');

      return JSON.stringify({
        images: [{ imageManifest: manifests[app], imageManifestMediaType: 'oci' }],
      });
    }

    // Like ECR: the manifest it gets must be the image it is told.
    expect(digestOf(option(args, '--image-manifest'))).toBe(option(args, '--image-digest'));
    expect(option(args, '--image-manifest-media-type')).toBe('oci');

    labelled.push(`${app} ${option(args, '--image-tag')} ${option(args, '--image-digest')}`);

    return '';
  };

  return { labelled, run };
};

describe('labelImages', () => {
  it('labels both images with the date and the short commit', () => {
    const { labelled, run } = fakeEcr();

    expect(labelImages(input, run)).toBe('2027.01.15-a1b2c3d');
    expect(labelled).toEqual([
      `api release-2027.01.15-a1b2c3d ${digestOf(manifests.api)}`,
      `web release-2027.01.15-a1b2c3d ${digestOf(manifests.web)}`,
    ]);
  });

  it('keeps the first name of a release that comes back: a rollback is not a new one', () => {
    const tags = [commit, 'release-2027.01.02-a1b2c3d'];
    const { labelled, run } = fakeEcr({
      [`api ${digestOf(manifests.api)}`]: tags,
      [`web ${digestOf(manifests.web)}`]: tags,
    });

    expect(labelImages(input, run)).toBe('2027.01.02-a1b2c3d');
    expect(labelled).toEqual([]);
  });

  it('finishes a run that stopped halfway, with the same name', () => {
    const { labelled, run } = fakeEcr({
      [`api ${digestOf(manifests.api)}`]: [commit, 'release-2027.01.14-a1b2c3d'],
    });

    expect(labelImages(input, run)).toBe('2027.01.14-a1b2c3d');
    expect(labelled).toEqual([`web release-2027.01.14-a1b2c3d ${digestOf(manifests.web)}`]);
  });

  it('gives a rebuild of the same commit on the same day its own name', () => {
    const { run } = fakeEcr({ 'web release-2027.01.15-a1b2c3d': ['release-2027.01.15-a1b2c3d'] });

    expect(labelImages(input, run)).toBe('2027.01.15-a1b2c3d.2');
  });

  it('stops when AWS refuses, instead of taking it for a free name', () => {
    const run = () => {
      throw Object.assign(new Error('Command failed'), { stderr: 'AccessDeniedException' });
    };

    expect(() => labelImages(input, run)).toThrow('Command failed');
  });

  it('says so when an image is gone: ECR deletes it 14 days after its build', () => {
    const { labelled, run } = fakeEcr({ [`web ${digestOf(manifests.web)}`]: null });

    expect(() => labelImages(input, run)).toThrow('is not in ECR any more');
    expect(labelled).toEqual([]);
  });

  it('never labels something else than the released image', () => {
    const other = `${commit}@sha256:${'1'.repeat(64)}`;
    const { run } = fakeEcr();

    expect(() => labelImages({ ...input, release: { ...release, api: other } }, run)).toThrow(
      'not the image',
    );
  });
});
