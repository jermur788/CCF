// CCF Multi-2D — minimal WebDriver BiDi client for Firefox, shaped like mg-cdp.mjs's Cdp so the real-input driver can reuse
// evaluate() / waitFor() / newWoodland() / seedTutorialOpeningNone() unchanged. Only the handful of CDP methods those
// helpers send are translated: Runtime.evaluate, Page.navigate, Page.addScriptToEvaluateOnNewDocument, Browser.close
// (Runtime.enable / Page.enable are no-ops). Input is never sent through BiDi: the real-input driver uses xdotool.
'use strict';

export class BidiAsCdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.context = null; this.events = []; }
  static async connect(port) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/session`);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('BiDi WebSocket failed')), { once: true });
    });
    const client = new BidiAsCdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined && client.pending.has(msg.id)) {
        const { resolve, reject } = client.pending.get(msg.id);
        client.pending.delete(msg.id);
        if (msg.type === 'error') reject(new Error(msg.error + ': ' + msg.message)); else resolve(msg.result);
      } else if (msg.type === 'event') client.events.push(msg);
    });
    await client.raw('session.new', { capabilities: {} });
    const tree = await client.raw('browsingContext.getTree', {});
    client.context = tree.contexts[0].context;
    return client;
  }
  raw(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async send(method, params = {}) {
    if (method === 'Runtime.enable' || method === 'Page.enable' || method === 'Log.enable' || method === 'Network.enable') return {};
    if (method === 'Runtime.evaluate') {
      // Serialise in the page so any JSON-able value comes back as one string (BiDi RemoteValue trees are verbose).
      const expression = `(async () => { const __v = await (${params.expression}); return __v === undefined ? '__undefined__' : JSON.stringify(__v); })()`;
      const r = await this.raw('script.evaluate', { expression, target: { context: this.context }, awaitPromise: true, resultOwnership: 'none' });
      if (r.type === 'exception') return { exceptionDetails: { text: r.exceptionDetails.text, exception: { description: r.exceptionDetails.text } } };
      const s = r.result && r.result.value;
      return { result: { value: s === '__undefined__' || s === undefined ? undefined : JSON.parse(s) } };
    }
    if (method === 'Page.navigate') {
      await this.raw('browsingContext.navigate', { context: this.context, url: params.url, wait: 'none' });
      return {};
    }
    if (method === 'Page.addScriptToEvaluateOnNewDocument') {
      await this.raw('script.addPreloadScript', { functionDeclaration: `() => { ${params.source} }` });
      return {};
    }
    if (method === 'Browser.close') { try { await this.raw('browser.close', {}); } catch { /* closing */ } return {}; }
    throw new Error('BidiAsCdp: unsupported method ' + method);
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}
