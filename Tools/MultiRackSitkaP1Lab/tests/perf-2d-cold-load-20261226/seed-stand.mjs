// Makes a woodland on a fresh server without opening a page, so the browser's first page load is a real cold load.
export async function seedStand(baseUrl, body) {
  const view = (await (await fetch(baseUrl + 'api/multi/view', { cache: 'no-store' })).json()).view;
  const res = await fetch(baseUrl + 'api/multi/woodland/new', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: new URL(baseUrl).origin },
    body: JSON.stringify({ ...body, fence: { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision } }),
  });
  if (res.status !== 200) throw new Error('woodland/new HTTP ' + res.status);
}
