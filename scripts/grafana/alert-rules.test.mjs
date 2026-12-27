import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toRuleGroup } from './alert-rules.mjs';

const alert = {
  id: 'disk-full',
  title: 'Disk almost full',
  urgent: false,
  source: 'metrics',
  query: 'disk_used',
  fires: { above: 0.8 },
  for: '15m',
  message: 'Look now.',
};

const ours = JSON.parse(readFileSync('deploy/grafana/alerts.json', 'utf8'));
const byId = Object.fromEntries(ours.map((one) => [one.id, one]));

describe('toRuleGroup', () => {
  const [rule] = toRuleGroup([alert], 'folder').rules;

  it('asks the numbers once a minute and compares the answer', () => {
    expect(toRuleGroup([alert], 'folder')).toMatchObject({ folderUid: 'folder', interval: 60 });
    expect(rule).toMatchObject({ uid: 'disk-full', title: 'Disk almost full', for: '15m' });
    expect(rule.data[0]).toMatchObject({
      refId: 'A',
      datasourceUid: 'grafanacloud-prom',
      model: { expr: 'disk_used', instant: true },
    });
    expect(rule.data[1].model).toMatchObject({
      type: 'threshold',
      expression: 'A',
      conditions: [{ evaluator: { type: 'gt', params: [0.8] } }],
    });
  });

  it('sends warnings by email and urgent ones to the phone', () => {
    const [urgent] = toRuleGroup([{ ...alert, urgent: true }], 'folder').rules;

    expect(rule.notification_settings.receiver).toBe('Email');
    expect(urgent.notification_settings.receiver).toBe('Discord');
  });

  it('asks the logs when the alert is about logs, and can fire below a limit', () => {
    const [logs] = toRuleGroup([{ ...alert, source: 'logs', fires: { below: 1 } }], 'folder').rules;

    expect(logs.data[0].datasourceUid).toBe('grafanacloud-logs');
    expect(logs.data[1].model.conditions[0].evaluator).toEqual({ type: 'lt', params: [1] });
  });

  it('stays quiet without an answer: one alert of its own says that nothing arrives', () => {
    expect(rule).toMatchObject({ noDataState: 'OK', execErrState: 'KeepLast' });
  });

  it('refuses an alert without a limit, or with a typo in a setting', () => {
    expect(() => toRuleGroup([{ ...alert, fires: {} }], 'folder')).toThrow(/disk-full/);
    expect(() => toRuleGroup([{ ...alert, source: 'metric' }], 'folder')).toThrow(/disk-full/);
  });
});

describe('our alerts (docs/infra/monitoring.md)', () => {
  it('has the baseline', () => {
    expect(Object.keys(byId).sort()).toEqual([
      'certificate-expiring',
      'crash-loop',
      'database-down',
      'disk-full',
      'github-unreachable',
      'memory-low',
      'nightly-missing',
      'no-logs',
      'nothing-arrives',
      'pod-restarts',
      'release-not-applied',
    ]);
  });

  it('rings the phone only for what the user chose (27 Dec 2026)', () => {
    expect(
      ours
        .filter(({ urgent }) => urgent)
        .map(({ id }) => id)
        .sort(),
    ).toEqual(['database-down', 'github-unreachable', 'release-not-applied']);
  });

  it('builds, each with what to do about it', () => {
    expect(toRuleGroup(ours, 'folder').rules).toHaveLength(ours.length);
    for (const { message } of ours) expect(message.length).toBeGreaterThan(20);
  });
});
