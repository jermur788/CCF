import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../catalog.mjs';
import {gitSources,paths,surfaceOf,here} from '../source.mjs';

// The whole-file review locks in reviewed.json catch new literals, callers and
// control-flow changes, including in files which have no authored player text.
// Also account for individual strings so removing a mapping fails the gate.
const excluded={
  ...JSON.parse(readFileSync(new URL("./map-exclusions.json",import.meta.url))),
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
for(const [id,key,next] of [['pocket','A9_2','welcome'],['replicate','A10_2','half'],['follow-up','W10_2','crowns']]) {
  const index=cards.findIndex(c=>c.id==='walk-'+next);
  assert.equal(cards[index-1].id,'opening-'+id);
  assert.equal(cards[index-1].groups[0].entries[0].key,key);
  assert.ok(fields[key].objective);
}

const csLiteral=/\$?"(?:\\.|\{Can\("[A-Za-z]+", "[A-Z]"\)\}|[^"\\])*"/g;
const jsLiteral=/'(?:\\.|[^'\\])*'/g;
const coordinate=(file,n,i)=>file+n+(i?'_'+(i+1):'');
function checkFile(file,source,keys) {
  const map=surfaceOf(paths[file])==='2D';
  // A line number covers a non-copy line. On mixed map lines only the
  // specified occurrences (line_ordinal, both 1-based) may be omitted.
  const reviewed=excluded[file].flatMap(([ranges,reason])=>ranges.split(' ').map(range=>{
    const [lines,ordinal]=range.split('_');
    const [a,b=a]=lines.split('-').map(Number);
    return {a,b,ordinal:Number(ordinal),reason};
  }));
  for(const [index,line] of source.split('\n').entries()) {
    if(/^\s*\/\//.test(line)) continue;
    const n=index+1;
    const strings=line.match(map?jsLiteral:csLiteral)||[];
    for(const [i,raw] of strings.entries()) {
      if(raw==='""'||raw==="''") continue;
      const key=coordinate(file,n,i);
      const reason=reviewed.find(r=>n>=r.a && n<=r.b && (!r.ordinal || r.ordinal===i+1))?.reason;
      if(!keys.has(key)) assert.ok(reason,key+' unaccounted '+raw);
      else if(map) assert.ok(!reason,key+' is both mapped and excluded');
    }
  }
}
for(const [file,path] of Object.entries(paths)) {
  if(surfaceOf(path)==='2D')
    assert.equal(readFileSync(here+'../../'+path,'utf8')===sources[file],true,'Working copy needs review in '+path);
  checkFile(file,sources[file],accounted);
}
for(const key of ['C162','R1983','R2027','W10_2','M2439']) {
  const missing=new Set(accounted);
  missing.delete(key);
  assert.throws(()=>checkFile(key[0],sources[key[0]],missing),/unaccounted/);
}
assert.throws(()=>checkFile('A',sources.A+"\nconst newInstruction = 'New tutorial message';",accounted),/unaccounted/);

// Derive roles from RackGuide and each local Card signature. Mask literals
// before splitting arguments so commas in prose, nested calls and checklists
// cannot change the argument positions.
function argumentsOf(code,start) {
  const args=[];
  let depth=0,from=start;
  for(let i=start;i<code.length;i++) {
    const ch=code[i];
    if(!depth && (ch===','||ch===')')) {
      args.push(code.slice(from,i).trim());
      if(ch===')') return args;
      from=i+1;
    } else if('({['.includes(ch)) depth++;
    else if(')}]'.includes(ch)) depth--;
  }
  throw Error('Unclosed guide call');
}
function parameters(code,name) {
  const start=code.indexOf(name);
  assert.ok(start>=0);
  return argumentsOf(code,start+name.length).map(p=>p.split(' =')[0].split(' ').at(-1));
}
const guide=parameters(sources.G,'public RackGuide(');
function mask(file) {
  return sources[file].split('\n').map((line,i)=>{
    let j=0;
    return line.replace(csLiteral,()=>coordinate(file,i+1,j++));
  }).join('\n');
}
const masked={G:mask('G'),V:mask('V')};
const reading=masked.V.match(/string Reading\([^]*?\n    }/)[0];
const calls=[];
for(const file of ['G','V']) {
  const local=parameters(sources[file],'RackGuide Card(');
  const code=masked[file];
  for(const match of code.matchAll(/(?:return |=> )(Card|new RackGuide|new)\(/g)) {
    const signature=match[1]==='Card'?local:guide;
    const call={};
    for(const [i,arg] of argumentsOf(code,match.index+match[0].length).entries()) {
      const key=arg.match(/^(\w+):/)?.[1]||signature[i];
      call[key]=arg;
    }
    // Resolve shared constants, the checklist and the follow-up's local
    // variables from their source assignments, including conditional branches.
    for(const variable of ['where','check','how','gap','habitat','ReturnHow','SpacingGuide']) {
      const owner=['ReturnHow','SpacingGuide'].includes(variable)?'G':'V';
      const assignments=[...masked[owner].matchAll(new RegExp('\\b'+variable+' = [^;]+;', 'g'))];
      for(const role of Object.keys(call)) if(new RegExp('\\b'+variable+'\\b').test(call[role]))
        call[role]+=' '+assignments.map(m=>m[0]).join(' ');
    }
    if(call.copy?.includes('Reading(')) call.copy+=' '+reading;
    calls.push(call);
  }
}
function checkRoles(cards) {
  const roles={Heading:['title'],Body:['copy','checks'],Prompt:['how'],Why:['why']};
  for(const card of cards) {
    const entries=card.groups[0].entries;
    const title=entries.find(e=>e.role==='Heading').key;
    const call=calls.find(c=>c.title?.split(/\W+/).includes(title));
    assert.ok(call,'Missing source call for '+card.id);
    for(const [role,names] of Object.entries(roles)) {
      const actual=entries.filter(e=>e.role===role);
      assert.ok(actual.length,card.id+' missing '+role);
      const expected=names.map(n=>call[n]).join(' ').split(/\W+/);
      for(const {key} of actual) assert.ok(expected.includes(key),card.id+' wrong '+role+' for '+key);
    }
  }
}
checkRoles(walk);
const swapped=structuredClone(walk);
for(const card of swapped) for(const entry of card.groups[0].entries)
  entry.role=({Body:'Prompt',Prompt:'Body'})[entry.role]||entry.role;
assert.throws(()=>checkRoles(swapped),/wrong Body/);
console.log('PASS map + walk order, literal exclusions, C# roles and negative mutations across',Object.keys(paths).length,'files');
