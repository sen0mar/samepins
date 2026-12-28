#!/usr/bin/env node
// Keeps one issue while the server should be rebuilt with a newer Amazon Linux: it gets no updates by
// itself (infra/README.md "Update the server").
// Run: node scripts/server-image/report-server-image.mjs   (CI: .github/workflows/nightly.yml)
import { readFileSync } from 'node:fs';
import { githubApi } from '../shared/github-api.mjs';
import { keepOneIssue } from '../shared/one-issue.mjs';
import { runCommand } from '../shared/run-command.mjs';

/** Amazon makes a new image nearly every week; we update about once a month. */
const MOST_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const NEWEST = '/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64';
const IN_CODE = /server_image = "(ami-[0-9a-f]+)"/;

export function findServerUpdate({ code, now }, run = runCommand) {
  const ours = IN_CODE.exec(code)?.[1];
  if (!ours) throw new Error('no server_image in infra/platform/server.tf');

  const newest = run('aws', [
    ...['ssm', 'get-parameter', '--name', NEWEST],
    ...['--query', 'Parameter.Value', '--output', 'text'],
  ]).trim();
  if (!newest.startsWith('ami-')) throw new Error('AWS names no newest image');

  const days = ageInDays(ours, now, run);

  return { due: ours !== newest && (days === null || days > MOST_DAYS), days, ours, newest };
}

/** Null when Amazon no longer offers the image. A filter, because asking for its ID would then fail. */
function ageInDays(image, now, run) {
  const images = JSON.parse(
    run('aws', [
      ...['ec2', 'describe-images', '--include-deprecated'],
      ...['--filters', `Name=image-id,Values=${image}`, '--query', 'Images', '--output', 'json'],
    ]),
  );
  const made = images.find(({ ImageId }) => ImageId === image)?.CreationDate;

  return made ? Math.floor((now - new Date(made)) / DAY_MS) : null;
}

const describe = ({ days, ours, newest }, runUrl) =>
  `The server runs an Amazon Linux image that ${days === null ? 'Amazon no longer offers' : `is ${days} days old`}, and a newer one exists. It gets no security updates by itself ([run](${runUrl})).

- Today: \`${ours}\`
- Newest: \`${newest}\`

What to do: \`infra/README.md\` "Update the server". It replaces the server, so visitors see "back soon" for some minutes.

This issue closes by itself once the newer image is in the code.`;

export function reportServerImage({ update, runUrl }, api) {
  return keepOneIssue(
    {
      isNeeded: update.due,
      name: 'server-update',
      title: 'Update the server: a newer Amazon Linux is out',
      body: describe(update, runUrl),
      done: `The code names a recent image again ([run](${runUrl})).`,
    },
    api,
  );
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GITHUB_RUN_ID, GH_TOKEN } = process.env;
  const code = readFileSync('infra/platform/server.tf', 'utf8');
  const update = findServerUpdate({ code, now: new Date() });
  console.info(update);

  const issue = await reportServerImage(
    { update, runUrl: `https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` },
    githubApi({ repository: GITHUB_REPOSITORY, token: GH_TOKEN }),
  );

  console.info(issue ? issue.html_url : 'No update due, and no open issue about it.');
}
