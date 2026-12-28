import {readFileSync,writeFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {catalog} from './catalog.mjs';
import {bundle} from './changes.mjs';
import {gitSources} from './source.mjs';

export async function apply(input,roots,dryRun=true) {
  const data=await catalog(), edits=Object.create(null);
  if(!Array.isArray(input?.changes) || !input.changes.length) throw Error('Empty or invalid bundle');
  const keys=new Map(Object.entries(data.fields).map(([key,f])=>[f.fieldId,key]));
  for(const {fieldId,newText} of input.changes) {
    if(typeof newText!=='string' || typeof fieldId!=='string' || Object.hasOwn(edits,keys.get(fieldId))
        || !keys.has(fieldId)) throw Error('Unknown or duplicate field');
    edits[keys.get(fieldId)]=newText;
  }
  // Never trust a path, offset, expression or replacement supplied by a download.
  const verified=bundle(data,edits);
  if(!isDeepStrictEqual(verified,input)) throw Error('Bundle differs from the recorded snapshot or contains invalid changes');
  const originals=gitSources(), files=new Map();
  for(const change of verified.changes) {
    const {path,surface,fieldId,locator,replacement}=change;
    if(!files.has(path)) {
      const file=resolve(realpathSync(roots[surface]),path);
      if(realpathSync(file)!==file || !lstatSync(file).isFile() || lstatSync(file).nlink!==1)
        throw Error('Unsafe file '+path);
      const text=readFileSync(file,'utf8');
      if(text!==originals[keys.get(fieldId)[0]]) throw Error('Checkout differs from snapshot in '+path);
      files.set(path,{file,text,patches:[]});
    }
    files.get(path).patches.push({...locator,replacement});
  }
  for(const item of files.values()) {
    let end=item.text.length;
    for(const {offset,raw,replacement} of item.patches.sort((a,b)=>b.offset-a.offset)) {
      if(offset+raw.length>end || item.text.slice(offset,offset+raw.length)!==raw) throw Error('Overlapping or stale source coordinates');
      item.text=item.text.slice(0,offset)+replacement+item.text.slice(offset+raw.length);
      end=offset;
    }
  }
  if(!dryRun) for(const {file,text} of files.values()) writeFileSync(file,text);
  return [...files.keys()];
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [file,map,walk,mode,...extra]=process.argv.slice(2);
  if(!walk || !['--dry-run','--write'].includes(mode) || extra.length)
    throw Error('Usage: node apply.mjs bundle.json map-checkout walk-checkout --dry-run|--write');
  const files=await apply(JSON.parse(readFileSync(file)),{'2D':map,'3D':walk},mode==='--dry-run');
  console.log(mode,files.join('\n'));
}
