import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../catalog.mjs';
import {gitSources,paths,surfaceOf,here} from '../source.mjs';

// The whole-file review locks in reviewed.json catch new literals, callers and
// control-flow changes, including in files which have no authored player text.
// Also account for individual strings so removing a mapping fails the gate.
const excluded={
  G:[
    ['59-108 207-360 376-409','UNITY_EDITOR only'],
    ['54','Punctuation inside the combined return instruction'],
    ['67-68 111','Tree name formatting and unused Opening() sample ID'],
    ['194-197 201 369-370 412-420','Trait and spray comparison keys']
  ],
  V:[
    ['25-31 74','Data keys and join punctuation'],
    ['82','Registered follow-up is restricted to Rack 1 by the map'],
    ['143','Second title is the unregistered-after-thinning objective, never sent by this runner']
  ],
  H:[
    ['31-46 51 53-251 252-302','HUD setup, classes, keycaps and persistent control strip'],
    ['303-326 328-329 331-352 353-355 357-359 361 368-390','Logging, sight layout, lens key format, status and persistent HUD controls'],
    ['411-414 416-418 428 498','Old half steps, obscured tablet objective, free play or absent after-thinning visit'],
    ['441-451 457 467-473 486-487 495 523-525 529 545','UI classes, key matching, join punctuation or predicate'],
    ['564-566 578-584','Badge and can comparison keys'],
    ['588-750','Inspector measurements, layout classes and key formatting']
  ],
  S:[
    ['1-728 733 755-758 760 778-792 807-985 1000-1190','Simulation data, diagnostics, tree identity, general inspection and tool state'],
    ['737 806','Empty mark comparison and punctuation within combined duplicate warning'],
    ['763','Retry command has no live HUD action'],
    ['1200-1214 1216-1222 1237-2000','Frame logging and generic inspection readout']
  ],
  J:[
    ['1-66 69-406 419-480 482-705 751-1200','Bridge protocol, diagnostics, connection errors and non-teaching state'],
    ['407-416 719 724-726 729 732-737','Refusal, mark and identity comparison keys']
  ],
  K:[['34 43 54 80 82-85 89','List identity, tree name formatting and mark keys']],
  D:[['1-21 23-303 305-480','HUD state, measurement formats, mark and storage keys, Editor helpers']],
  F:[['1-171','Step machine and tree IDs, no authored prompts']],
  L:[['1-280','Half-rack calculation and saved state keys, no authored prompts']]
};
const {fields,cards}=await catalog();
const sources=gitSources();
const walk=cards.filter(c=>c.surface==='3D');
assert.deepEqual(walk.map(c=>c.id.slice(5)),['welcome','inspect','paint','rival','habitat','protect','own','another','raise','lower','return','half','crowns','light','shade','layers']);
assert.equal(cards[cards.findIndex(c=>c.id==='walk-half')+1].id,'second-half-return');
assert.equal(cards[cards.findIndex(c=>c.id==='closing')+1].id,'walk-layers');
const accounted=new Set(cards.flatMap(c=>c.groups.flatMap(g=>g.entries.map(e=>e.key))));
assert.deepEqual(new Set(Object.keys(fields)),accounted);
for(const [file,path] of Object.entries(paths)) {
  if(surfaceOf(path)==='2D') {
    assert.equal(readFileSync(here+'../../'+path,'utf8')===sources[file],true,'Working copy needs review in '+path);
    continue;
  }
  const reviewed=excluded[file].flatMap(([ranges,reason])=>ranges.split(' ').map(range=>{
    const [a,b=a]=range.split('-').map(Number);
    return {a,b,reason};
  }));
  for(const [index,line] of sources[file].split('\n').entries()) {
    if(/^\s*\/\//.test(line)) continue;
    const n=index+1;
    const strings=line.match(/\$?"(?:\\.|\{Can\("[A-Za-z]+", "[A-Z]"\)\}|[^"\\])*"/g)||[];
    for(const [i,raw] of strings.entries()) {
      if(raw==='""') continue;
      const key=file+n+(i?'_'+(i+1):'');
      if(!accounted.has(key)) assert.ok(reviewed.some(r=>n>=r.a && n<=r.b && r.reason),key+' unaccounted '+raw);
    }
  }
}
console.log('PASS walk order and reviewed exclusions across',Object.keys(excluded).length,'bridge files');
