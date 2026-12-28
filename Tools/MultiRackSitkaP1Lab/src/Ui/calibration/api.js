// JSON calls to the Calibration Workbench routes (same origin, relative to /s/<capability>/).

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function call(method, path, body) {
  const init = { method, headers: { Accept: 'application/json' }, cache: 'no-store', credentials: 'same-origin' };
  if (body !== undefined) {
    const upload = body instanceof Blob;
    init.headers['Content-Type'] = upload ? body.type : 'application/json';
    init.body = upload ? body : JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiError(0, 'NetworkError', 'The workbench server could not be reached.');
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const notice = payload && payload.error ? payload.error : null;
    throw new ApiError(response.status, notice ? notice.code : 'HttpError',
      notice ? notice.message : 'The server answered ' + response.status + '.');
  }
  return payload;
}

const q = encodeURIComponent;

export const api = {
  stands: () => call('GET', 'api/calibration/stands'),
  state: () => call('GET', 'api/calibration/state'),
  session: (standId) => call('POST', 'api/calibration/session', { standId }),
  tuning: (values, client, seq) => call('POST', 'api/calibration/tuning', { values, client, seq }),
  mark: (action, treeId) => call('POST', 'api/calibration/mark', treeId ? { action, treeId } : { action }),
  explain: (treeId) => call('GET', 'api/calibration/explain/' + q(treeId)),
  compare: (a, b) => call('GET', 'api/calibration/compare?a=' + q(a) + '&b=' + q(b)),
  extend: () => call('GET', 'api/calibration/extend'),
  tag: (treeId, tag, note) => call('POST', 'api/calibration/tag', { treeId, tag, note }),
  removeTag: (number) => call('POST', 'api/calibration/tag/remove', { number }),
  casebook: (note) => call('POST', 'api/calibration/casebook', note ? { note } : {}),
  providers: () => call('GET', 'api/calibration/providers'),
  chat: (provider, model, message, screenId) => call('POST', 'api/calibration/chat', screenId ? { provider, model, message, screenId } : { provider, model, message }),
  screen: (picture) => call('POST', 'api/calibration/chat/screen', picture),
  voice: (sound) => call('POST', 'api/calibration/voice', new Blob(sound, { type: 'application/octet-stream' })),
  build: (request) => call('POST', 'api/calibration/build', { request }),
  clearChat: () => call('POST', 'api/calibration/chat/clear', {}),
  context: () => call('GET', 'api/calibration/context'),
};
