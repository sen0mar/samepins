const TEST_PROJECT = 'dev.samepins.test-project';
const TEST_HELPER = 'org.testcontainers.ryuk';
const COMPOSE_PROJECT = 'com.docker.compose.project';
const K3D_CLUSTER = 'k3d.cluster';
const MINIKUBE_PROFILE = 'name.minikube.sigs.k8s.io';

const OURS = 'samepins';

// deploy/k3d/up.sh tags each build with the date, and k3d has its own copy.
const CLUSTER_BUILD = /^samepins\/[a-z]+:dev-\d{14}$/;
const TOOL_IMAGE = /^(ghcr\.io\/k3d-io|testcontainers)\//;

const clusterOf = ({ labels }) => labels[K3D_CLUSTER] ?? labels[MINIKUBE_PROFILE];

/** A cluster is several containers and volumes, deleted together with one command. */
function sortClusters(containers) {
  const byName = Map.groupBy(containers.filter(clusterOf), clusterOf);

  return [...byName].map(([name, nodes]) => {
    const isK3d = K3D_CLUSTER in nodes[0].labels;
    const running = nodes.some((node) => node.running);
    const volumes = [...new Set(nodes.flatMap((node) => node.volumes))];
    const command = isK3d ? `k3d cluster delete ${name}` : `minikube delete -p ${name}`;
    const item = { kind: 'cluster', name, volumes, command };

    if (!isK3d || name !== OURS)
      return { ...item, group: 'ask', why: 'a Kubernetes cluster that is not from Samepins' };
    if (running)
      return { ...item, group: 'ask', why: 'our throwaway test cluster, but it is running now' };

    return { ...item, group: 'remove', why: 'our throwaway test cluster: up.sh builds a new one' };
  });
}

function sortContainer({ id, name, labels, volumes }, folderExists) {
  const item = { kind: 'container', name, volumes, command: `docker rm -v ${id}` };
  const testFolder = labels[TEST_PROJECT];
  const project = labels[COMPOSE_PROJECT];

  if (testFolder && folderExists(testFolder))
    return { ...item, group: 'keep', why: `test database that pnpm test reuses (${testFolder})` };
  if (testFolder)
    return { ...item, group: 'remove', why: `test database of a deleted folder (${testFolder})` };
  if (labels[TEST_HELPER])
    return { ...item, group: 'keep', why: 'helper of a test run, stops by itself' };
  if (project === OURS) return { ...item, group: 'keep', why: 'local service for pnpm dev' };

  return {
    ...item,
    group: 'ask',
    why: project ? `belongs to the project "${project}"` : 'not from Samepins',
  };
}

/**
 * The tests' builder keeps each build step as a hidden untagged image. Docker often deletes them
 * with the image, but not always, and then the next step shows up as a leftover.
 * Returns the steps that nothing else is built on, top first.
 */
function stepsUnder(image, images) {
  const step = images.find(({ id, names }) => id === image.parent && names.length === 0);
  const isShared = images.filter(({ parent }) => parent === step?.id).length > 1;

  return step && !isShared ? [step.id, ...stepsUnder(step, images)] : [];
}

/** Fills in a script's own variables, so `tool:$VERSION` reads as `tool:v2`. */
function fillVariables(text) {
  const values = new Map(
    [...text.matchAll(/^(\w+)=["']?([^"'\s]*)/gm)].map(([, name, value]) => [name, value]),
  );

  return text.replace(/\$\{?(\w+)\}?/g, (written, name) => values.get(name) ?? written);
}

function sortImage({ id, names, size, ownSize, steps }, usedBy, files) {
  const name = names[0] ?? id;
  // Deleting by id sometimes leaves the build steps behind, so name them too.
  const command = `docker rmi ${(names.length ? names : [id, ...steps]).join(' ')}`;
  const item = { kind: 'image', name, size, ownSize, command };
  const mentionedBy = files.find(({ text }) => [id, ...names].some((ref) => text.includes(ref)));

  if (usedBy) return { ...item, group: 'keep', why: `used by ${usedBy}` };
  if (names.length === 0) return { ...item, group: 'remove', why: 'untagged, nothing uses it' };
  if (names.every((ref) => CLUSTER_BUILD.test(ref)))
    return { ...item, group: 'remove', why: 'build for an earlier test cluster' };
  if (mentionedBy) return { ...item, group: 'keep', why: `named in ${mentionedBy.project}` };
  if (name.startsWith('rancher/k3s:'))
    return { ...item, group: 'remove', why: 'Kubernetes version that no project names' };
  if (name.startsWith(`${OURS}/`)) return { ...item, group: 'keep', why: 'our own build' };
  if (TOOL_IMAGE.test(name)) return { ...item, group: 'keep', why: 'helper of k3d or the tests' };

  return { ...item, group: 'ask', why: 'no container or project names it' };
}

// Volumes hold data, so an unused one is never more than "ask".
function sortVolume({ name, labels, size }, usedBy) {
  const item = { kind: 'volume', name, size, command: `docker volume rm ${name}` };
  const project = labels[COMPOSE_PROJECT];

  if (usedBy) return { ...item, group: 'keep', why: `used by ${usedBy}` };
  if (project === OURS) return { ...item, group: 'keep', why: 'data of our local services' };

  return {
    ...item,
    group: 'ask',
    why: project ? `data of the project "${project}"` : 'no container uses it',
  };
}

/** Sorts what Docker holds into remove, ask and keep. Decides nothing: the user does. */
export function sortDocker({ containers, images, volumes, files, folderExists }) {
  const clusters = sortClusters(containers);
  const single = containers.filter((container) => !clusterOf(container));
  const sorted = single.map((container) => sortContainer(container, folderExists));

  const goesWithCluster = new Set(clusters.flatMap((cluster) => cluster.volumes));
  const filledFiles = files.map((file) => ({ ...file, text: fillVariables(file.text) }));
  const leaving = new Set(
    [...clusters, ...sorted].filter(({ group }) => group === 'remove').map(({ name }) => name),
  );
  const staying = containers.filter(
    (container) => !leaving.has(clusterOf(container) ?? container.name),
  );

  const isUsed = ({ id }) => containers.some(({ imageId }) => imageId === id);
  const isBuildStep = ({ id, names }) =>
    names.length === 0 && images.some(({ parent }) => parent === id);

  return [
    ...clusters,
    ...sorted,
    ...images
      .filter((image) => isUsed(image) || !isBuildStep(image))
      .map((image) => ({ ...image, steps: stepsUnder(image, images) }))
      .map((image) =>
        sortImage(image, staying.find(({ imageId }) => imageId === image.id)?.name, filledFiles),
      ),
    ...volumes
      .filter(({ name }) => !goesWithCluster.has(name))
      .map((volume) =>
        sortVolume(
          volume,
          containers.find(({ volumes: used }) => used.includes(volume.name))?.name,
        ),
      ),
  ];
}
