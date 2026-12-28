import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const here = fileURLToPath(new URL('.',import.meta.url));
export const refs = {'2D':'434bb481927252000204140646f8a776e2180818','3D':'9684229f3fa28fe57c9344b7428c74ff79095c20'};
const map = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/';
const walk = 'Assets/ForestPrototype/Bridge/';
export const paths = {
  A:map+'tutorial/lessons/01-reading-releasing.js', B:map+'tutorial/lessons/02-next-generation.js',
  C:map+'tutorial/curriculum.js', R:map+'tutorial/runner.js', W:map+'walk.js', M:map+'main.js',
  T:map+'tutorial/checks.js', P:map+'tutorial/persistence.js',
  G:walk+'RackCoach.cs', V:walk+'RackFieldVisit.cs', H:walk+'RackWalkHud.cs',
  S:walk+'RackStand.cs', J:walk+'RackSession.cs', K:walk+'RackCompetitors.cs',
  F:walk+'RackFirstWalk.cs', L:walk+'RackHalf.cs', D:walk+'RackHudState.cs'
};
export const surfaceOf = path => path.endsWith('.cs')?'3D':'2D';
export function gitSources(revisions=refs) {
  return Object.fromEntries(Object.entries(paths).map(([key,path])=>[key,
    execFileSync('git',['show', revisions[surfaceOf(path)]+':'+path],{cwd:here,encoding:'utf8'})]));
}
export function fingerprints(sources) {
  return Object.fromEntries(Object.entries(sources).map(([key,text])=>[key,createHash('sha256').update(text).digest('hex')]));
}
export function audit(sources) {
  const expected = JSON.parse(readFileSync(here+'tests/reviewed.json'));
  for (const [key,hash] of Object.entries(fingerprints(sources))) {
    if (hash !== expected[key]) throw Error('Review new strings, order and exclusions in '+paths[key]+' before refreshing the snapshot.');
  }
}

// Coordinates name a literal by file, 1-based line and optional 1-based occurrence.
// Only the reviewed regular literals on these lines are accepted. Never evaluate edits.
const expressions = {
  example:'tree name', 'Tree(first.Starter)':'tree name', 'Tree(first.HabitatTree)':'tree name',
  tree:'tree name', key:'key', status:'mark', year:'year', 'half.New':'trees marked',
  'half.WithOneOrTwo':'groups with rivals', 's.Occupied + 1':'rack number',
  'currentRack + 1':'current rack', 'session.Rack + 1':'starting rack',
  'cell.Light.Value:0.000':'light index','bright.Light.Value:0.000':'first reading',
  's.Draft.Crop':'crop count','s.Draft.Habitat':'habitat count','s.Draft.Fell':'fell count',
  'Can("CropTree", "C")':'blue can prompt','Can("HabitatTree", "H")':'white can prompt',
  'Can("PendingFell", "X")':'orange can prompt'
};
// Keep operators, expressions and shared labels outside the author's control.
const joins = {
  S806:['mark'],A36:['half'], G54:['return button'], C152:['step'], R375:['year','stage'], R379_2:['year'],
  R751:['tree name','earlier reading'], R1417:['rack number'], W70:['rack name'],
  C139:['percent'], C142:['percent'], C167:['topic']
};
// Values concatenated outside the selected source span stay visibly locked.
// They belong in the preview but must never be written into the literal.
const edges={
  C144:['','{waiting count}'],C132:['','{reduction}'],C133:['','{reduction}'],C134:['','{reduction}'],C136:['{increase}',''],
  C152:['','{total}'],C159:['','{crop count}'],C160:['{rival count}',''],C161_2:['{crown count}',''],
  K60:['','{tree name}'],K71_2:['{rival count}',''],S737_3:['{mark}',''],V71:['','{species}'],
  W67:['{count}',''],W67_2:['{count}',''],W68_2:['{count}',''],W68_3:['{count}',''],
  W69:['{draft marks}','{rack name}.'],W71:['{draft marks}','{rack name}.'],H409:['','{return button}']
};
export function locate(sources,key) {
  const [,file,number,ordinal] = key.match(/^([A-Z])(\d+)(?:_(\d+))?$/);
  const path=paths[file], surface=surfaceOf(path), line=Number(number);
  const lines=sources[file].split('\n'), row=lines[line-1];
  const matches = [...row.matchAll(surface==='3D' ? /\$?"(?:\\.|\{Can\("[A-Za-z]+", "[A-Z]"\)\}|[^"\\])*"/g : /'(?:\\.|[^'\\])*'/g)];
  const first=(ordinal||1)-1, labels=joins[key]||[];
  const start=matches[first]?.index, last=matches[first+labels.length];
  if (!last) throw Error('Missing literal '+key);
  const raw=row.slice(start,last.index+last[0].length);
  const interpolated=raw.startsWith('$'), quote=interpolated?'"':raw[0];
  const tokens=[];
  function token(name,raw) {
    if(!name) throw Error('Unknown interpolation in '+key+' '+raw);
    const label='{'+name+'}';
    tokens.push({label,raw});
    return label;
  }
  function decode(str) {
    let value=str.slice(interpolated?2:1,-1);
    if(interpolated) value=value.replace(/\{\{|\}\}|\{([^{}]+)\}/g,(m,expr)=>expr?token(expressions[expr],m):m[0]);
    return value.replace(/\\(u[\da-fA-F]{4}|["'\\nrtbf])/g,(_,ch)=>ch==="'"?"'":JSON.parse('"\\'+ch+'"'));
  }
  let original=decode(matches[first][0]);
  labels.forEach((name,i)=>{
    const a=matches[first+i], b=matches[first+i+1];
    original+=token(name,row.slice(a.index+a[0].length-1,b.index+1))+decode(b[0]);
  });
  const offset=lines.slice(0,line-1).reduce((sum,l)=>sum+l.length+1,0)+start;
  const objective=['A9_2','A10_2','W10_2'].includes(key);
  return {...(objective?{objective:true}:{}),edges:edges[key]||null,surface,sourceCommit:refs[surface],path,locator:{line,column:start+1,offset,raw},original,quote,interpolated,tokens};
}
