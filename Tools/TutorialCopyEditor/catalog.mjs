import {audit,gitSources,locate,refs} from './source.mjs';
import {mapCards} from './map.mjs';
import {walkCards} from './walk.mjs';

export async function catalog() {
  const sources=gitSources();
  audit(sources);
  const fields={}, cards=[];
  function add(id,stage,act,context,main,variants,optional=false,progress=null) {
    if(!context || !main.Heading || Object.values(variants).some(v=>!v)) throw Error('Missing context for '+id);
    const surface=id.startsWith('walk-') && id!=='walk-mark'?'3D':'2D';
    const groups=[];
    for(const [name,roles] of Object.entries({'Main copy':main,...variants})) {
      const entries=[];
      for(const [role,keys] of Object.entries(roles)) {
        if(!keys) continue;
        for(const key of keys.trim().split(/ +/)) {
          const part=entries.filter(e=>e.role===role).length+1;
          const fieldId=[id,name,role,part].join('.').toLowerCase().replace(/[^a-z0-9.]+/g,'-');
          const field=fields[key]??={fieldId,cardId:id,...locate(sources,key)};
          if(field.surface!==surface) throw Error('Wrong surface '+id+' '+key);
          entries.push({role,key});
        }
      }
      groups.push({name,entries,replaces:Object.keys(roles)});
    }
    cards.push({id,stage,act,surface,optional,progress,context,groups});
  }
  // walk.js shows the marking objective while waiting, before Unity takes over.
  const openings={
    pocket:['A9_2',1,1,'Begin Scenario 1 on desktop. The map shows this for up to 20 seconds before the first walk.'],
    replicate:['A10_2',1,3,'After confirming the first half, start the next walk. This appears for up to 20 seconds before marking.'],
    'follow-up':['W10_2',2,null,'Start the Year 4 marking visit in Rack 1. This appears for up to 20 seconds before the crown check.']
  };
  function visit(name) {
    if(openings[name]) {
      const [key,stage,act,context]=openings[name];
      add('opening-'+name,stage,act,context,{Heading:key},{
        ...(name==='pocket'?{'Opening dialog title':{Title:'W322'},'Desktop could not open':{Message:'W495 W413'}}:{}),
        'Still waiting after 20 seconds':{Message:name==='pocket'?'W340 W340_2':'W340 W340_3'},
        'Walk has opened':{Message:'W337'}
      });
    }
    walkCards(name,add);
  }
  visit('pocket');
  await mapCards(sources,add,visit);
  return {refs,fields,cards};
}
