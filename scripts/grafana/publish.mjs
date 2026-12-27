#!/usr/bin/env node
// Sends our dashboard and alerts (deploy/grafana/) to Grafana Cloud, over what is there.
// Run: node scripts/grafana/publish.mjs   (CI: .github/workflows/grafana.yml)
import { readFileSync } from 'node:fs';
import { toRuleGroup } from './alert-rules.mjs';

const FOLDER = { uid: 'samepins', title: 'Samepins' };

/** What Grafana answers when a folder with this name or id is already there. */
const ALREADY_THERE = [409, 412];

function grafanaApi({ url, token, fetch }) {
  return async (method, path, body, alsoFine = []) => {
    const response = await fetch(new URL(path, url).href, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok && !alsoFine.includes(response.status))
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  };
}

export async function publish({ url, token, alerts, dashboard, fetch = globalThis.fetch }) {
  if (!url?.startsWith('https://')) throw new Error('GRAFANA_URL must start with https://');

  const call = grafanaApi({ url, token, fetch });

  // Asking whether it is there needs more rights than making it.
  await call('POST', '/api/folders', FOLDER, ALREADY_THERE);

  await call('POST', '/api/dashboards/db', {
    dashboard: { ...dashboard, id: null },
    folderUid: FOLDER.uid,
    overwrite: true,
  });

  const group = toRuleGroup(alerts, FOLDER.uid);
  await call('PUT', `/api/v1/provisioning/folder/${FOLDER.uid}/rule-groups/${group.title}`, group);
}

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../../deploy/grafana/${file}`, import.meta.url), 'utf8'));

if (import.meta.main) {
  const alerts = read('alerts.json');

  await publish({
    url: process.env.GRAFANA_URL,
    token: process.env.GRAFANA_TOKEN,
    alerts,
    dashboard: read('overview.json'),
  });
  console.log(`Published the dashboard and ${alerts.length} alerts.`);
}
