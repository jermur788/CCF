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
  const visit=name=>walkCards(name,add);
  visit('pocket');
  await mapCards(sources,add,visit);
  return {refs,fields,cards};
}
