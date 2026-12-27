// Turns our short list of alerts (deploy/grafana/alerts.json) into Grafana's long form.
const SOURCES = { metrics: 'grafanacloud-prom', logs: 'grafanacloud-logs' };

// The contact points, made by hand in Grafana because they hold addresses (infra/README.md "Monitoring").
const PHONE = 'Discord';
const EMAIL = 'Email';

const GROUP = 'samepins';

/** `{ above: 0.8 }` or `{ below: 1 }`, as Grafana writes it. */
function evaluator({ id, fires }) {
  if (typeof fires?.above === 'number') return { type: 'gt', params: [fires.above] };
  if (typeof fires?.below === 'number') return { type: 'lt', params: [fires.below] };

  throw new Error(`Alert ${id}: "fires" needs a number in "above" or "below".`);
}

function toRule(alert) {
  const datasourceUid = SOURCES[alert.source];
  if (!datasourceUid) throw new Error(`Alert ${alert.id}: unknown source "${alert.source}".`);

  const query = {
    refId: 'A',
    datasourceUid,
    relativeTimeRange: { from: 600, to: 0 },
    model: { refId: 'A', expr: alert.query, instant: true, range: false, queryType: 'instant' },
  };
  const limit = {
    refId: 'B',
    datasourceUid: '__expr__',
    relativeTimeRange: { from: 0, to: 0 },
    model: {
      refId: 'B',
      type: 'threshold',
      expression: 'A',
      conditions: [{ evaluator: evaluator(alert) }],
    },
  };

  return {
    uid: alert.id,
    title: alert.title,
    condition: 'B',
    data: [query, limit],
    for: alert.for,
    // No answer isn't bad news here: `nothing-arrives` watches for that, so one problem sends one alert.
    noDataState: 'OK',
    execErrState: 'KeepLast',
    annotations: { summary: alert.message },
    labels: { urgency: alert.urgent ? 'urgent' : 'warning' },
    notification_settings: { receiver: alert.urgent ? PHONE : EMAIL },
  };
}

/** One group, which replaces the one before: an alert that leaves the file leaves Grafana too. */
export function toRuleGroup(alerts, folderUid) {
  return {
    title: GROUP,
    folderUid,
    interval: 60,
    rules: alerts.map((alert) => ({ ...toRule(alert), folderUID: folderUid, ruleGroup: GROUP })),
  };
}
