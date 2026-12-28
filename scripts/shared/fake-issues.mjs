/** For tests. A GitHub that has these open issues; `sent` holds every change asked of it. */
export function fakeIssues(issues = []) {
  const sent = [];
  const record = (method) => (path, body) =>
    Promise.resolve(sent.push([method, path, body]) && { html_url: 'https://issue' });

  return { sent, get: () => Promise.resolve(issues), post: record('POST'), patch: record('PATCH') };
}
