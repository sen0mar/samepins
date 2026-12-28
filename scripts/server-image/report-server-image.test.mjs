import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { findServerUpdate, reportServerImage } from './report-server-image.mjs';

const NOW = new Date('2027-01-25T05:17:00Z');
const code = '  server_image = "ami-0aaaaaaaaaaaaaaaa"\n';

const images = (...list) =>
  JSON.stringify(list.map(([ImageId, CreationDate]) => ({ ImageId, CreationDate, Name: ImageId })));

const find = (newest, known) => {
  const { run, commands } = fakeShell({
    'aws ssm get-parameter': `${newest}\n`,
    'aws ec2 describe-images': images(...known),
  });

  return { update: findServerUpdate({ code, now: NOW }, run), commands };
};

const ours = (date) => ['ami-0aaaaaaaaaaaaaaaa', date];
const newer = ['ami-0bbbbbbbbbbbbbbbb', '2027-01-20T00:00:00.000Z'];

describe('findServerUpdate', () => {
  it('is due when ours is over 30 days old and a newer one exists', () => {
    const { update, commands } = find(newer[0], [ours('2026-12-19T06:03:46.000Z'), newer]);

    expect(update).toEqual({
      due: true,
      days: 36,
      ours: 'ami-0aaaaaaaaaaaaaaaa',
      newest: 'ami-0bbbbbbbbbbbbbbbb',
    });
    expect(commands.join('\n')).toContain('al2023-ami-kernel-default-arm64');
  });

  it('waits until ours is 30 days old: Amazon makes a new one nearly every week', () => {
    expect(find(newer[0], [ours('2027-01-02T00:00:00.000Z'), newer]).update.due).toBe(false);
  });

  it('has nothing to say when ours is the newest, however old', () => {
    const old = ours('2026-11-01T00:00:00.000Z');

    expect(find(old[0], [old]).update.due).toBe(false);
  });

  it('is due when Amazon no longer offers ours', () => {
    expect(find(newer[0], [newer]).update).toMatchObject({ due: true, days: null });
  });

  it('fails when the code or AWS names no image, instead of staying quiet', () => {
    const { run } = fakeShell({ 'aws ssm get-parameter': '\n' });

    expect(() => findServerUpdate({ code: 'nothing', now: NOW }, run)).toThrow(/server_image/);
    expect(() => findServerUpdate({ code, now: NOW }, run)).toThrow(/newest/);
  });
});

describe('reportServerImage', () => {
  it('opens an issue that names the new image and the steps', async () => {
    const sent = [];
    const api = {
      get: () => Promise.resolve([]),
      post: (path, body) => Promise.resolve(sent.push([path, body])),
    };

    const update = { due: true, days: 36, ours: 'ami-old', newest: 'ami-new' };
    await reportServerImage({ update, runUrl: 'https://run' }, api);

    const [[path, issue]] = sent;
    expect(path).toBe('issues');
    expect(issue.title).toMatch(/server/i);
    expect(issue.body).toContain('ami-new');
    expect(issue.body).toContain('36 days');
    expect(issue.body).toContain('Update the server');
  });
});
