import { test } from 'node:test';
import assert from 'node:assert/strict';

class MockNode {
  constructor(tag = 'div', id = null) {
    this._attrs = new Map();
    if (id) this._attrs.set('id', id);
    this._listeners = new Map();
    this.tagName = tag.toUpperCase();
    this.localName = tag.toLowerCase();
    this.id = id || '';
    this.hidden = false;
    this.disabled = false;
    this.scrollTop = 0;
    this.children = [];
    this._text = '';
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  }
  get textContent() {
    return this._text || this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('');
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  setAttribute(k, v) { this._attrs.set(k, String(v)); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
  removeAttribute(k) { this._attrs.delete(k); }
  hasAttribute(k) { return this._attrs.has(k); }
  append(...parts) { this.children.push(...parts.filter((p) => p !== null && p !== undefined)); }
  appendChild(child) { if (child !== null && child !== undefined) this.children.push(child); return child; }
  replaceChildren(...parts) { this._text = ''; this.children = parts.filter((p) => p !== null && p !== undefined); }
  addEventListener(type, fn) { this._listeners.set(type, fn); }
  focus() {}
  contains() { return false; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

function makeNode(tag = 'div', id = null) {
  return new MockNode(tag, id);
}

test('Inspect Cell 409 refusal followed by failed rack refresh clears "Reading cell detail…", keeps refusal, offers Re-read, and does not claim current view', async () => {
  const nodes = new Map();
  const byId = (id) => {
    if (!nodes.has(id)) nodes.set(id, makeNode('div', id));
    return nodes.get(id);
  };
  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origFetch = globalThis.fetch;
  const origNode = globalThis.Node;

  globalThis.Node = MockNode;

  globalThis.document = {
    getElementById: byId,
    createElement: (tag) => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: (t) => String(t),
    querySelector: () => null,
    querySelectorAll: () => [],
    body: makeNode('body'),
  };
  globalThis.window = { innerWidth: 1920, setTimeout: () => 0, clearTimeout: () => {} };

  try {
    const { hooks, state } = await import('../../src/Ui/multi/store.js');
    const { inspectCellAtPoint } = await import('../../src/Ui/multi/modes/interactive.js');

    const origHooks = { ...hooks };
    hooks.renderAll = () => {};
    hooks.reread = () => {};

    const areas = ['MA-A', 'MA-B', 'MA-C', 'MA-D', 'MA-E'].map((areaId, i) => ({
      areaId,
      name: 'Rack ' + (i + 1),
      trees: [],
      cropTreeIds: [],
      habitatTreeIds: [],
      extent: { minXM: i * 20, minZM: 0, sideM: 20 },
    }));

    state.mapMode = 'cell';
    state.areaId = 'MA-A';
    state.singleLaneMode = false;
    state.busy = false;
    state.lock = null;
    state.cellLoading = false;
    state.cellDetail = null;
    state.manualAlert = null;
    state.labels = { MultiNothingChanged: 'Nothing changed' };
    state.view = {
      sessionId: 'sess-1',
      planStateRevision: 0,
      source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 },
      areas,
      pending: [],
      approved: null,
      events: [],
    };
    state.stage4 = {
      models: { adultModelVersion: 1 },
      pendingPrunes: [],
      approvedPrunes: [],
      areas: [{
        areaId: 'MA-A',
        ground: [{
          column: 1,
          row: 1,
          polygon: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }, { u: 0, v: 10 }],
        }],
      }],
    };

    let standCalls = 0;
    let headingWhileRefreshing = null;
    globalThis.fetch = async (url, init) => {
      const s = String(url);
      if (s.includes('api/multi/cell')) {
        return {
          status: 409,
          json: async () => ({
            view: state.view,
            refusal: {
              code: 'PlayerPlanStateStale',
              message: 'the Work Plan changed since this view was read; nothing changed, re-read the current view',
            },
          }),
        };
      }
      if (s.includes('api/multi/stand')) {
        standCalls += 1;
        headingWhileRefreshing = byId('cell-heading').textContent;
        throw new TypeError('Failed to fetch (simulated offline)');
      }
      throw new Error('Unexpected fetch: ' + s + ' ' + JSON.stringify(init));
    };

    await inspectCellAtPoint('MA-A', 5, 5);

    assert.ok(standCalls >= 1, 'expected rack refresh attempt after 409');
    assert.doesNotMatch(headingWhileRefreshing, /Reading/, 'cell panel must be repainted BEFORE waiting for rack refresh: ' + headingWhileRefreshing);
    assert.doesNotMatch(byId('cell-heading').textContent, /Reading/, 'heading must not stay stuck on Reading cell detail…');
    assert.match(byId('cell-heading').textContent, /choose a 2\.5 m cell/, 'cleared cell prompt must be visible');
    assert.ok(state.manualAlert, 'alert must be displayed');
    const alertText = state.manualAlert.parts.map((p) => p.textContent).join(' ');
    assert.match(alertText, /^Refused: Inspect cell/, 'must preserve refusal title: ' + alertText);
    assert.match(alertText, /Work Plan changed/, 'must preserve refusal message: ' + alertText);
    assert.doesNotMatch(alertText, /page now shows the current view/i, 'must not claim page is current: ' + alertText);
    const hasRefusalCode = state.manualAlert.parts.some((p) => p.getAttribute?.('data-refusal-code') === 'PlayerPlanStateStale');
    assert.equal(hasRefusalCode, true, 'must keep refusal code attribute');
    const hasReread = state.manualAlert.parts.some((p) => p.getAttribute?.('data-focus-key') === 'alert-reread');
    assert.equal(hasReread, true, 'must offer Re-read button');

    Object.assign(hooks, origHooks);
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
    globalThis.fetch = origFetch;
    globalThis.Node = origNode;
  }
});
