import test from 'node:test';
import assert from 'node:assert/strict';
import { state, hooks } from '../../src/Ui/multi/store.js';
import { onAdvance } from '../../src/Ui/multi/commands.js';

const nodes = new Map();
const get = id => {
  if (!nodes.has(id)) nodes.set(id,{dataset:{},focus(){},showModal(){ this.open = true; }});
  return nodes.get(id);
};
globalThis.document = {getElementById:get};
const dialog = get('consent-dialog');
const order = {areaId:'A',treeId:'1'};
function setup(racks) {
  const areas = Array.from({length:racks},(_,i) => ({areaId:i ? 'B'+i : 'A',trees:[{treeId:'1',isLiving:true}]}));
  Object.assign(state,{view:{areas,source:{ecologicalYear:0},pending:[],approved:null},
    selected:{A:'1'},drafts:{},stage4:{pendingPrunes:[],approvedPrunes:[]},ecology:{},busy:false,inspection:null});
  dialog.open = false;
}
test('count each kind in draft and approved plans across the whole woodland', () => {
  for (const ready of [false,true]) {
    setup(ready ? 3 : 1);
    const prefix = ready ? 'approved' : 'pending';
    if (ready) state.view.approved = {orders:[order]};
    else state.view.pending = [order];
    state.stage4[prefix+'Prunes'] = [order];
    state.stage4.jayWindstorms = {[prefix+'Salvage']:[order]};
    state.ecology = {[prefix+'Clear']:[order],[prefix+'Planting']:[order]};
    state.drafts.A = {ref:'1',ids:['2','3']};
    onAdvance();
    assert.equal(get('consent-text').textContent,'5 orders are waiting in the Work Plan.');
    assert.match(get('consent-title').textContent, ready ? /all 3 racks/ : /the rack/);
    assert.match(get('consent-drafts').textContent,/2 unsent draft choices/);
    assert.equal(get('consent-execute').hidden,false);
  }
});
test('drafts alone offer no Execute and time guards take precedence', () => {
  setup(1);
  state.drafts.A = {ref:'1',ids:['2']};
  hooks.allowLessonTime = () => false;
  onAdvance();
  assert.equal(dialog.open,false);
  hooks.allowLessonTime = () => true;
  for (const guard of ['busy','inspection','batch','queueRunning']) {
    state[guard] = true;
    onAdvance();
    assert.equal(dialog.open,false);
    state[guard] = null;
  }
  onAdvance();
  assert.equal(dialog.open,true);
  assert.equal(get('consent-execute').hidden,true);
  assert.match(get('consent-drafts').textContent,/1 unsent draft choice will be cleared/);
});
