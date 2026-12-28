const AUTHOR = 'github-actions[bot]';

/**
 * One GitHub issue about one thing: opened while it is needed, kept up to date, and closed with the
 * comment `done` once it isn't. `name` is its label, and hidden in the text to find it again: a label
 * can be missing or removed.
 */
export async function keepOneIssue({ isNeeded, name, title, body, done }, api) {
  const mark = `<!-- ${name} -->`;
  const text = `${body}\n\n${mark}`;
  const issues = await api.get('issues?state=open&per_page=100');
  const open = issues.find(({ user, body: old }) => user.login === AUTHOR && old?.includes(mark));

  if (isNeeded && open) return api.patch(`issues/${open.number}`, { body: text });
  if (isNeeded) return api.post('issues', { title, body: text, labels: [name] });
  if (!open) return null;

  await api.post(`issues/${open.number}/comments`, { body: done });

  return api.patch(`issues/${open.number}`, { state: 'closed', state_reason: 'completed' });
}
