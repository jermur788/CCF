import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { nextFocusPane } from '../../src/Ui/multi/candidate-cycling.js';

test('F-07 both F6 directions stay with the browser when only the map is open', () => {
  const main = readFileSync(new URL('../../src/Ui/multi/main.js', import.meta.url), 'utf8');
  const handler = main.slice(main.indexOf('  function onPaneSwitch('), main.indexOf('  function onPaneTab('));
  const actions = [];
  const onSwitch = runInNewContext(handler + '\nonPaneSwitch', {
    nextFocusPane, currentFocusPane: () => 'map', paneFocusables: () => [],
    focusMapViewport: () => actions.push('focus'), paneFocusFromF6: null,
  });
  for (const shiftKey of [true, false]) onSwitch({ shiftKey, preventDefault: () => actions.push('cancel') });
  assert.deepEqual(actions, []);
});
