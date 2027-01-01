import assert from 'node:assert/strict';
import { fresh, idle, settle, output } from './session.mjs';

await fresh(async page => {
  const key = name => page.keyboard.press(name);
  const click = selector => page.click(selector);
  const check = async kind => {
    await idle(page);
    await settle(page);
    const status = await page.evaluate(() => {
      const byId = store.byId;
      return [store.state.candidateFilter, ...['crop','habitat'].map(k => byId('cand-'+k+'-toggle').getAttribute('aria-pressed')),
        byId('candidate-cue').hidden ? '' : byId('candidate-cue').textContent];
    });
    const crop = kind === 'crop', habitat = kind === 'habitat';
    assert.deepEqual(status,[{crop,habitat},String(crop),String(habitat),
      crop ? 'Crop Candidates' : habitat ? 'Habitat Candidates' : '']);
  };
  await click('#side [data-pane-button="tree"]');
  await click('#quick-id');
  await key('f');
  await check('');
  await page.evaluate(() => store.byId('quick-id').value = '');
  for (const tag of ['textarea','select','div']) {
    await page.evaluate(name => {
      const field = document.createElement(name);
      field.id = 'typing-test';
      if (name === 'div') field.contentEditable = 'true';
      document.body.append(field);
      field.focus();
      if (document.activeElement !== field) throw Error('field did not take focus');
    },tag);
    await key('f');
    await check('');
    await page.evaluate(() => document.getElementById('typing-test').remove());
  }
  await page.locator('#view25d-host').focus();
  for (const chord of ['Control+f','Meta+f','Alt+f']) await key(chord);
  await check('');
  await key('?');
  await page.waitForSelector('#shortcuts-dialog[open]');
  assert.match(await page.innerText('#shortcuts-list'),/F\s+Cycle candidate overlays/);
  await key('f');
  await check('');
  await key('Escape');
  for (const height of [1080,720]) {
    await page.setViewportSize({width:height*16/9,height});
    await page.locator('#view25d-host').focus();
    const images = [];
    for (const kind of ['crop','habitat']) {
      await page.keyboard.down('f');
      await page.keyboard.down('f');
      await page.keyboard.up('f');
      await page.waitForFunction(k => store.state.candidates?.[k]?.length > 0 &&
        store.byId('announce').textContent.toLowerCase().includes(k),kind);
      await check(kind);
      assert.ok(await page.locator('#candidate-cue').isVisible());
      images.push((await page.screenshot({path:output+'/02-'+kind+'-'+height+'.png'})).toString('base64'));
    }
    const proof = await page.context().browser().newPage();
    await proof.setViewportSize({width:height*16/9,height:2*height});
    await proof.setContent('<body style="margin:0">'+images.map(data =>
      '<img style="display:block" src="data:image/png;base64,'+data+'">').join(''));
    await proof.screenshot({path:output+'/02-f-key-lens-cycle-'+height+'.png'});
    await proof.close();
    await key('f');
    await check('');
  }
  // Candidate clearance can close Overlays to reveal the ring.
  async function toggle(kind) {
    if (!await page.isVisible('#overlays-panel')) await click('#overlays-toggle');
    await click('#cand-' + kind + '-toggle');
  }
  await toggle('crop');
  await check('crop');
  await toggle('habitat');
  await check('habitat');
  await key('f');
  await check('');
  await toggle('crop');
  await key('f');
  await check('habitat');
  await key('g');
  await check('');
});
console.log('PASS F, overlays, typing, modifiers, repeat, help, dialog and G');
