import assert from 'node:assert/strict';
import { fresh, idle, settle } from '../stand-map-playtest-ux-20261231/session.mjs';

await fresh(async page => {
  const key = name => page.keyboard.press(name);
  const focus = () => page.locator('#view25d-host').focus();
  const ready = async () => {
    await idle(page);
    await page.waitForFunction(() => store.state.candidates?.key === store.rootKey() && store.selectedId());
    await settle(page);
  };
  await focus();
  for (const kind of ['crop','habitat']) {
    await key('f');
    await page.waitForFunction(k => store.state.candidateFilter[k] && store.state.candidates?.[k]?.length, kind);
    await ready();
  }

  async function pressWhileSaving(action, keys, refuse = false) {
    await focus();
    const before = await page.evaluate(() => store.selectedId());
    const release = Promise.withResolvers();
    const path = '**/habitat/' + action;
    await page.route(path, async route => {
      await release.promise;
      if (refuse) await route.fulfill({ json:{error:{code:'TestGuard', message:'Test refusal'}} });
      else await route.continue();
    }, {times:1});
    const saving = page.waitForRequest(path);
    await key('h');
    await saving;
    try {
      for (const chord of keys) await key(chord);
      assert.equal(await page.evaluate(() => store.selectedId()), before);
    } finally { release.resolve(); }
    await ready();
    // Compute the expected steps on the refreshed list, including a tree which just rejoined it.
    const result = await page.evaluate(async ({before,keys}) => {
      const { orderSpatially, stepThrough } = await import('./multi/candidate-cycling.js');
      const { areaId, candidates } = store.state;
      const at = treeId => ({ areaId, treeId, zM:store.treeIn(areaId, treeId).zm });
      const entries = orderSpatially(candidates.habitat.filter(c => c.areaId === areaId &&
        !store.isHabitatTree(areaId,c.treeId)).map(c => at(c.treeId)), [areaId]);
      let cursor = at(before);
      for (const chord of keys) cursor = stepThrough(entries,cursor,chord === 'Tab' ? 1 : -1).entry;
      return { marked:store.isHabitatTree(areaId,before), actual:store.selectedId(), expected:cursor.treeId };
    }, {before,keys});
    console.log(action, keys, refuse, result);
    assert.equal(result.marked, action === 'mark' && !refuse);
    assert.equal(result.actual, result.expected);
  }
  // This rack starts with only three suggestions. Restore the list between cases.
  for (const keys of [['Tab'],['Shift+Tab'],['Tab','Tab']]) {
    await pressWhileSaving('mark',keys);
    await focus();
    const undo = page.waitForRequest('**/habitat/unmark');
    await key('z');
    await undo;
    await ready();
  }
  await pressWhileSaving('mark',[]);
  await pressWhileSaving('unmark',['Tab']);
  await pressWhileSaving('mark',['Tab'],true);
});
