import {readFileSync,writeFileSync} from 'node:fs';
import {catalog} from './catalog.mjs';
import {here} from './source.mjs';
const read=file=>readFileSync(here+file,'utf8');
const data=await catalog();
const html=read('template.html')
  .replace('/*CHANGES*/',()=>read('changes.mjs').replace(/^export /gm,''))
  .replace('/*EDITOR*/',()=>read('editor.js'))
  .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
if(process.argv.includes('--check')) {
  if(html!==read('index.html')) throw Error('Run generate.mjs to update index.html');
} else writeFileSync(here+'index.html',html);
for(const label of ['2D','3D']) console.log(label,data.cards.filter(c=>c.surface===label).length);
console.log('Fields',Object.keys(data.fields).length);
