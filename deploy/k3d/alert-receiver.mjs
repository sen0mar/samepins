// Stands in for GitHub and Discord in the throwaway cluster (deploy/k3d/alerts.sh): it remembers
// what Flux sends them, and answers as GitHub does, so Flux can see what it already said.
import { createServer } from 'node:http';

const statuses = [];
const messages = [];

async function readJson(request) {
  const parts = await Array.fromAsync(request);

  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

/** GitHub's "combined status": the newest one of each name. */
function combinedStatus(sha) {
  const newest = new Map(
    statuses.filter((status) => status.sha === sha).map((status) => [status.context, status]),
  );

  return { sha, statuses: [...newest.values()] };
}

async function answer(request) {
  const { method, url } = request;
  const path = new URL(url, 'http://receiver').pathname;
  const [, sha] = /\/(?:commits|statuses)\/([0-9a-f]{40})(?:\/status)?$/.exec(path) ?? [];

  if (path === '/received') return { statuses, messages };
  if (method === 'GET' && sha) return combinedStatus(sha);

  if (method === 'POST' && sha) {
    statuses.push({ sha, ...(await readJson(request)) });

    return statuses.at(-1);
  }

  if (method === 'POST' && path === '/discord/slack') {
    messages.push(await readJson(request));

    return {};
  }

  return null;
}

createServer(async (request, response) => {
  const body = await answer(request);
  const status = body === null ? 404 : request.method === 'POST' ? 201 : 200;

  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}).listen(8080);
