export async function prepare(base, mixed) {
  const headers = { Origin: new URL(base).origin, 'Content-Type': 'application/json' };
  const get = async path => (await (await fetch(base + 'api/multi/' + path, { headers })).json());
  const { sessionId, source, planStateRevision } = (await get('view')).view;
  const recipe = mixed ? { choice: 'demo1', demo1: (await get('woodland/options')).demo1.presets[0].values }
    : { choice: 'scenario-1-replica' };
  const body = { fence: { sessionId, source, planStateRevision }, ...recipe, economyEnabled: false, confirmDiscardUnsaved: true };
  const response = await fetch(base + 'api/multi/woodland/new', { method: 'POST', headers, body: JSON.stringify(body) });
  if (!response.ok) throw Error(await response.text());
}
