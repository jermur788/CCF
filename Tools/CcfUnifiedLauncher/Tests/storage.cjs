// Feed the actual injected script through stdin. Use only a synthetic session address.
// This checks the JavaScript, not WebView2's document-created timing or native messages.
const vm = require('node:vm');
const assert = require('node:assert/strict');
const input = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));

function documentAt(href, frame = false) {
  class Storage {
    values = new Map([['unrelated', 'local only']]);
    getItem(key) { return this.values.get(key) ?? null; }
    setItem(key, value) { this.values.set(key, value); }
    removeItem(key) { this.values.delete(key); }
    clear() { this.values.clear(); }
  }
  const messages = [];
  const localStorage = new Storage();
  const window = { localStorage, chrome: { webview: { postMessage: value => messages.push(value) } } };
  vm.runInNewContext(input.script, { window, top: frame ? {} : window, location: { href }, Storage });
  return { localStorage, messages };
}

for (const other of [documentAt(input.page.replace('41111', '41112')), documentAt(input.page + '/other'),
                     documentAt(input.page, true)]) {
  assert.equal(other.localStorage.getItem('ccf-theme'), null);
  other.localStorage.setItem('ccf-theme', 'elsewhere');
  assert.equal(other.messages.length, 0);
}
const { localStorage, messages } = documentAt(input.page);
assert.equal(localStorage.getItem('ccf-theme'), 'dark');
assert.equal(localStorage.getItem('ccf.multi.demo1.builder-unlock.v1'), '1');
assert.equal(localStorage.getItem('ccf.multi.tutorial.v1'), '{}');
assert.equal(localStorage.getItem('ccf-view-brightness'), '1');
localStorage.setItem('ccf-theme', 'light');
assert.equal(messages[0]['ccf-theme'], 'light');
assert.equal(messages[0].unrelated, undefined);
localStorage.removeItem('ccf.multi.tutorial.v1');
assert.equal(messages[1]['ccf.multi.tutorial.v1'], undefined);
localStorage.clear();
assert.equal(Object.keys(messages[2]).length, 0);
