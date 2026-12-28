import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gitSources,refs,here,paths,locate,surfaceOf,audit} from '../source.mjs';
import {catalog} from '../catalog.mjs';
import {bundle} from '../changes.mjs';
import {apply} from '../apply.mjs';

const data=await catalog(), sources=gitSources(), edits={};
const scratch=mkdtempSync(join(tmpdir(),'ec-'));
const roots={'2D':join(scratch,'map'),'3D':join(scratch,'walk')};
const target=key=>join(roots[surfaceOf(paths[key])],paths[key]);
const read=()=>Object.fromEntries(Object.keys(paths).map(k=>[k,readFileSync(target(k),'utf8')]));
try {
  for(const [key,text] of Object.entries(sources)) {
    assert.throws(()=>audit({...sources,[key]:text+'\n"new message"'}),/Review new strings/);
    mkdirSync(dirname(target(key)),{recursive:true});
    writeFileSync(target(key),text);
  }
  // Remaining module imports are data and utility modules, also from the pinned map revision.
  const base=paths.A.split('tutorial/')[0];
  const modules=execFileSync('git',['ls-tree','--full-tree','-r','--name-only',refs['2D'],base],{cwd:here,encoding:'utf8'}).split('\n');
  for(const path of modules.filter(p=>p.endsWith('.js') && !Object.values(paths).includes(p))) {
    const file=join(roots['2D'],path);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,execFileSync('git',['show',refs['2D']+':'+path],{cwd:here,maxBuffer:16000000}));
  }
  const original=await import(pathToFileURL(target('C')));
  const lessons=original.LESSONS.filter(l=>l.scenarioId==='scenario-1');
  const steps=lessons.flatMap(l=>l.steps);
  assert.deepEqual(data.cards.filter(c=>c.surface==='2D' && c.progress && c.id!=='second-half-return').map(c=>c.id),steps.map(s=>s.id));
  for (const step of steps) {
    const card=data.cards.find(c=>c.id===step.id);
    for(const [role,text] of [['Heading',step.prompt],['Body',step.how],['Why',step.why]]) {
      const actual=card.groups[0].entries.filter(e=>e.role===role).map(e=>data.fields[e.key].original).join('');
      assert.equal(actual,text||'',step.id+' '+role);
    }
  }
  assert.equal(new Set(data.cards.map(c=>c.id)).size,data.cards.length);
  for(const [key,field] of Object.entries(data.fields)) {
    const {offset,raw}=field.locator;
    assert.equal(sources[key[0]].slice(offset,offset+raw.length),raw);
    assert.deepEqual(locate(sources,key),((({fieldId,cardId,...rest})=>rest)(field)));
    assert.ok(field.original.trim(),key);
    edits[key]=field.objective?'Walk '+key+' "it\'s" \\ {forest} $':field.original+' "it\'s" \\ \n {forest} $ ${test} ` </script> '+key;
  }
  const input=JSON.parse(JSON.stringify(bundle(data,edits)));
  for(const key of ['A9_2','A10_2','W10_2']) {
    assert.ok(data.fields[key].objective);
    for(const value of ['x','🌲'.repeat(60)]) assert.equal(bundle(data,{[key]:value}).changes.length,1);
    for(const value of ['', '🌲'.repeat(60)+'x', 'a\nb','x\t','\r','\x00','\x7f','\x9f'])
      assert.throws(()=>bundle(data,{[key]:value}),/1–120/);
    const invalid=structuredClone(input);
    const entry=invalid.changes.find(c=>c.fieldId===data.fields[key].fieldId);
    entry.newText='x'.repeat(121);
    entry.replacement="'"+entry.newText+"'";
    await assert.rejects(apply(invalid,roots,false),/1–120/);
    assert.deepEqual(read(),sources);
  }
  const bad=structuredClone(input);
  bad.changes.at(-1).original+='!';
  await assert.rejects(apply(bad,roots,false),/differs/);
  const tampered=structuredClone(input);
  tampered.changes[0].replacement='danger';
  await assert.rejects(apply(tampered,roots,false),/differs/);
  assert.throws(()=>bundle(data,{G135:'missing'}),/Keep/);
  await apply(input,roots,true);
  assert.deepEqual(read(),sources);
  writeFileSync(target('B'),sources.B+' ');
  await assert.rejects(apply(input,roots,false),/differs/);
  assert.deepEqual(read(),{...sources,B:sources.B+' '});
  writeFileSync(target('B'),sources.B);
  const files=await apply(input,roots,false);
  const after=read();
  for(const [key,value] of Object.entries(edits)) assert.equal(locate(after,key).original,value,key);
  for(const key of Object.keys(paths)) if(!files.includes(paths[key])) assert.equal(after[key],sources[key]);
  execFileSync(process.execPath,['--input-type=module','-e','for (const url of process.argv.slice(1)) await import(url)',...['A','B','C','W','R'].map(key=>pathToFileURL(target(key)).href)],{stdio:'inherit'});
  // The main entry point bootstraps the DOM, so syntax-check it separately.
  execFileSync(process.execPath,['--check',target('M')],{stdio:'inherit'});
  // Parse the modified files with the SDK's own Roslyn, without building any game code.
  const lab=join(here,'../MultiRackSitkaP1Lab');
  const sdk=execFileSync('dotnet',['--list-sdks'],{cwd:lab,encoding:'utf8'}).match(/^8\.0\.133 \[(.*)\]/m);
  assert.ok(sdk,'SDK 8.0.133 required');
  const roslyn=join(sdk[1],'8.0.133/Roslyn/bincore');
  const csharp=files.filter(p=>p.endsWith('.cs')).map(p=>join(roots['3D'],p));
  const check=join(scratch,'Parse.cs');
  writeFileSync(check,`using System; using System.IO; using Microsoft.CodeAnalysis; using Microsoft.CodeAnalysis.CSharp;
class Parse { static int Main(string[] files) {
  foreach (string file in files) foreach (var diag in CSharpSyntaxTree.ParseText(File.ReadAllText(file)).GetDiagnostics())
    if (diag.Severity == DiagnosticSeverity.Error) { Console.WriteLine(diag.ToString()); return 1; }
  return 0;
}}`);
  const runtime=execFileSync('dotnet',['--list-runtimes'],{cwd:lab,encoding:'utf8'}).match(/^Microsoft.NETCore.App (8\.[\d.]+) \[(.*)\]/m);
  const dll=join(scratch,'Parse.dll');
  const assemblies=['Microsoft.CodeAnalysis','Microsoft.CodeAnalysis.CSharp'];
  const options={cwd:lab,stdio:'inherit'};
  execFileSync('dotnet',[join(roslyn,'csc.dll'),'-nologo','-out:'+dll,
    ...['System.Private.CoreLib','System.Runtime','System.Console','System.Collections.Immutable'].map(n=>'-r:'+join(runtime[2],runtime[1],n+'.dll')),
    ...assemblies.map(n=>'-r:'+join(roslyn,n+'.dll')),check],options);
  for(const n of assemblies) writeFileSync(join(scratch,n+'.dll'),readFileSync(join(roslyn,n+'.dll')));
  writeFileSync(join(scratch,'Parse.runtimeconfig.json'),JSON.stringify({runtimeOptions:{tfm:'net8.0',framework:{name:'Microsoft.NETCore.App',version:runtime[1]}}}));
  execFileSync('dotnet',[dll,...csharp],options);
  console.log('PASS',steps.length,'steps',data.cards.length,'cards',input.changes.length,'fields',files.length,'files, stale refusal, JS import, C# syntax');
} finally { rmSync(scratch,{recursive:true,force:true}); }
