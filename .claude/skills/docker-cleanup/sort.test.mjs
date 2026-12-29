import { describe, expect, it } from 'vitest';
import { sortDocker } from './sort.mjs';

const REPO = '/repos/samepins';

const container = (name, extra = {}) => ({
  id: `id-${name}`,
  name,
  imageId: 'sha256:none',
  running: false,
  labels: {},
  volumes: [],
  ...extra,
});

const image = (id, names, extra = {}) => ({ id, names, size: '1GB', ownSize: '1MB', ...extra });

const volume = (name, labels = {}) => ({ name, labels, size: '10MB' });

function sort(facts, { folders = [], files = [] } = {}) {
  const items = sortDocker({
    containers: [],
    images: [],
    volumes: [],
    files,
    folderExists: (folder) => folders.includes(folder),
    ...facts,
  });

  return Object.fromEntries(items.map((item) => [item.name, item]));
}

describe('containers', () => {
  it('removes a test database whose folder is gone and keeps the others', () => {
    const labels = (folder) => ({ 'dev.samepins.test-project': folder });

    const items = sort(
      {
        containers: [
          container('old', { labels: labels('/tmp/wt/packages/db') }),
          container('current', { labels: labels(`${REPO}/packages/db`) }),
        ],
      },
      { folders: [`${REPO}/packages/db`] },
    );

    expect(items.old).toMatchObject({ group: 'remove', command: 'docker rm -v id-old' });
    expect(items.current.group).toBe('keep');
  });

  it('keeps our Compose services, and asks about every container it does not know', () => {
    const items = sort({
      containers: [
        container('samepins-postgres-1', { labels: { 'com.docker.compose.project': 'samepins' } }),
        container('other-db-1', { labels: { 'com.docker.compose.project': 'other' } }),
        container('mystery', { volumes: ['0123abc'] }),
      ],
    });

    expect(items['samepins-postgres-1'].group).toBe('keep');
    expect(items['other-db-1']).toMatchObject({
      group: 'ask',
      why: expect.stringContaining('other'),
    });
    expect(items.mystery).toMatchObject({ group: 'ask', volumes: ['0123abc'] });
  });
});

it('keeps the cleanup helper of a test run, which stops by itself', () => {
  const items = sort({
    containers: [container('ryuk', { labels: { 'org.testcontainers.ryuk': 'true' } })],
  });

  expect(items.ryuk.group).toBe('keep');
});

describe('clusters', () => {
  const node = (name, cluster, extra) =>
    container(name, { labels: { 'k3d.cluster': cluster }, ...extra });

  it('shows one line per cluster, and removes ours only when it is stopped', () => {
    const containers = [
      node('k3d-samepins-server-0', 'samepins'),
      node('k3d-samepins-lb', 'samepins'),
    ];

    const stopped = sort({ containers });
    const running = sort({ containers: [{ ...containers[0], running: true }, containers[1]] });

    expect(Object.keys(stopped)).toEqual(['samepins']);
    expect(stopped.samepins).toMatchObject({
      group: 'remove',
      command: 'k3d cluster delete samepins',
    });
    expect(running.samepins.group).toBe('ask');
  });

  it('asks about minikube and about k3d clusters of other projects', () => {
    const items = sort({
      containers: [
        container('minikube', { labels: { 'name.minikube.sigs.k8s.io': 'minikube' } }),
        node('k3d-demo-server-0', 'demo'),
      ],
    });

    expect(items.minikube).toMatchObject({ group: 'ask', command: 'minikube delete -p minikube' });
    expect(items.demo.group).toBe('ask');
  });
});

describe('images', () => {
  it('keeps an image that a container we keep still uses', () => {
    const items = sort({
      containers: [container('mystery', { imageId: 'sha256:a' })],
      images: [image('sha256:a', [])],
    });

    expect(items['sha256:a'].group).toBe('keep');
  });

  it('removes an untagged image once the only container using it goes', () => {
    const items = sort({
      containers: [
        container('old', {
          imageId: 'sha256:a',
          labels: { 'dev.samepins.test-project': '/tmp/gone' },
        }),
      ],
      images: [image('sha256:a', [])],
    });

    expect(items['sha256:a']).toMatchObject({ group: 'remove', command: 'docker rmi sha256:a' });
  });

  it('removes dated cluster builds and old Kubernetes versions, not the current ones', () => {
    const files = [{ project: 'samepins', text: 'K3S_IMAGE=rancher/k3s:v2' }];

    const items = sort(
      {
        images: [
          image('sha256:a', ['samepins/api:dev-20261222171433']),
          image('sha256:b', ['samepins/api:dev']),
          image('sha256:c', ['rancher/k3s:v1']),
          image('sha256:d', ['rancher/k3s:v2']),
        ],
      },
      { files },
    );

    expect(items['samepins/api:dev-20261222171433'].group).toBe('remove');
    expect(items['samepins/api:dev'].group).toBe('keep');
    expect(items['rancher/k3s:v1'].group).toBe('remove');
    expect(items['rancher/k3s:v2'].group).toBe('keep');
  });

  it('removes every name of an old build, because one name left would keep it', () => {
    const names = ['samepins/web:dev-20261222171433', 'samepins/web:dev-20261222171925'];

    const items = sort({ images: [image('sha256:a', names)] });

    expect(items[names[0]].command).toBe(`docker rmi ${names.join(' ')}`);
  });

  it('removes an old build with the hidden build steps under it, top first', () => {
    const items = sort({
      images: [
        image('sha256:top', [], { parent: 'sha256:step2' }),
        image('sha256:step2', [], { parent: 'sha256:step1' }),
        image('sha256:step1', [], { parent: 'sha256:base' }),
        image('sha256:base', ['samepins/postgres:dev']),
      ],
    });

    expect(Object.keys(items)).toEqual(['sha256:top', 'samepins/postgres:dev']);
    expect(items['sha256:top']).toMatchObject({
      group: 'remove',
      command: 'docker rmi sha256:top sha256:step2 sha256:step1',
    });
  });

  it('leaves the build steps that another image still needs', () => {
    const items = sort({
      images: [
        image('sha256:old', [], { parent: 'sha256:shared' }),
        image('sha256:new', ['samepins/postgres:test'], { parent: 'sha256:shared' }),
        image('sha256:shared', []),
      ],
    });

    expect(items['sha256:old'].command).toBe('docker rmi sha256:old');
    expect(items['sha256:shared']).toBeUndefined();
  });

  it('keeps an image that any project mentions by name or digest, and asks about the rest', () => {
    const files = [
      { project: 'samepins', text: 'FROM node:24.24.0@sha256:abc' },
      { project: 'other', text: 'image: postgres:16' },
    ];

    const items = sort(
      {
        images: [
          image('sha256:abc', ['node:24']),
          image('sha256:b', ['postgres:16']),
          image('sha256:c', ['kicbase/stable:v0']),
        ],
      },
      { files },
    );

    expect(items['node:24'].group).toBe('keep');
    expect(items['postgres:16']).toMatchObject({
      group: 'keep',
      why: expect.stringContaining('other'),
    });
    expect(items['kicbase/stable:v0'].group).toBe('ask');
  });

  it('keeps an image whose version a script writes as a variable, and asks about other versions', () => {
    const text = [
      'TOOL_VERSION=v2',
      'HELPER_VERSION="v5"',
      'docker run "example/tool:$TOOL_VERSION@sha256:$TOOL_SHA256"',
      'docker run example/helper:${HELPER_VERSION}',
    ].join('\n');

    const items = sort(
      {
        images: [
          image('sha256:a', ['example/tool:v1']),
          image('sha256:b', ['example/tool:v2']),
          image('sha256:c', ['example/helper:v5']),
        ],
      },
      { files: [{ project: 'samepins', text }] },
    );

    expect(items['example/tool:v1'].group).toBe('ask');
    expect(items['example/tool:v2'].group).toBe('keep');
    expect(items['example/helper:v5'].group).toBe('keep');
  });
});

describe('volumes', () => {
  it('never suggests removing a volume without a look inside', () => {
    const items = sort({
      containers: [container('mystery', { volumes: ['used'] })],
      volumes: [
        volume('used'),
        volume('samepins_postgres-data', { 'com.docker.compose.project': 'samepins' }),
        volume('other_data', { 'com.docker.compose.project': 'other' }),
        volume('0123abc'),
      ],
    });

    expect(items.used.group).toBe('keep');
    expect(items['samepins_postgres-data'].group).toBe('keep');
    expect(items.other_data).toMatchObject({ group: 'ask', why: expect.stringContaining('other') });
    expect(items['0123abc'].group).toBe('ask');
  });

  it('leaves out the volumes a cluster takes with it', () => {
    const items = sort({
      containers: [
        container('minikube', {
          labels: { 'name.minikube.sigs.k8s.io': 'minikube' },
          volumes: ['minikube-data'],
        }),
      ],
      volumes: [volume('minikube-data')],
    });

    expect(items['minikube-data']).toBeUndefined();
    expect(items.minikube.volumes).toEqual(['minikube-data']);
  });
});
