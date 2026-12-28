const $=selector=>document.querySelector(selector);
function node(tag,text='',className='') {
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=className;
  return el;
}
const {cards,fields}=data;
const keysOf=card=>new Set(card.groups.flatMap(group=>group.entries.map(e=>e.key)));
const uses=Object.fromEntries(Object.keys(fields).map(key=>[key,cards.filter(c=>keysOf(c).has(key))]));
const surface=card=>card.surface==='3D'?'3D Walk':'2D Map';
const badge=card=>node('span',surface(card),'badge '+(card.surface==='3D'?'walk':''));
const number=card=>String(cards.indexOf(card)+1).padStart(2,'0');
const stage=card=>'Stage '+card.stage+(card.act?' · Act '+card.act:'');
const heading=card=>card.groups[0].entries[0].key;
const name=card=>number(card)+' · '+fields[heading(card)].original;
const storageKey='ccf.scenario1.tutorial.draft';
let saved=null, conflict=false, focusKey;
let edits={}, current=cards[0], group=0, filter='All', canSave=true;
const has=key=>Object.hasOwn(edits,key);
const text=key=>has(key)?edits[key]:fields[key].original;
const changed=card=>[...keysOf(card)].some(has);
const filtered=()=>cards.filter(c=>filter==='All'||filter===surface(c)||(filter==='Changed'&&changed(c)));
const invalid=()=>Object.keys(edits).find(k=>checkTokens(fields[k],text(k)));
function warning(message) {
  $('#alert').hidden=!message;
  $('#alert').textContent=message;
}
function restore() {
  try {saved=localStorage.getItem(storageKey);} catch {canSave=false;return;}
  if(!saved) return;
  try {
    const draft=JSON.parse(saved);
    const entries=Object.entries(draft.edits);
    if(entries.some(([key,e])=>!Object.hasOwn(fields,key) || e.original!==fields[key].original ||
      e.raw!==fields[key].locator.raw || e.ref!==fields[key].sourceCommit || typeof e.text!=='string')) throw Error();
    edits=Object.fromEntries(entries.map(([k,v])=>[k,v.text]));
  } catch {
    canSave=false;
    warning('A different or unreadable draft is preserved in this browser. Nothing was loaded. Export your work before leaving, or Reset all to replace that draft.');
  }
}
function newerDraft() {
  conflict=true;
  canSave=false;
  warning('Another tab changed the draft. Saving here is paused. Export any edits in this tab, then reload to see the saved draft.');
  $('#all').disabled=true;
}
window.addEventListener('storage',event=>{
  if((event.key===storageKey || event.key===null) && event.newValue!==saved) {
    newerDraft();
    update();
  }
});
function persist() {
  if(!canSave) return;
  try {
    // Also check synchronously in case the other tab's event is still queued.
    if(conflict || localStorage.getItem(storageKey)!==saved) return newerDraft();
    const draft=Object.fromEntries(Object.entries(edits).map(([k,value])=>[k,{text:value,original:fields[k].original,raw:fields[k].locator.raw,ref:fields[k].sourceCommit}]));
    const value=JSON.stringify({edits:draft});
    localStorage.setItem(storageKey,value);
    saved=value;
  } catch {canSave=false;}
}
function select(card,index=0) {
  current=card;
  group=index;
  focusKey=null;
  draw();
  update();
  $('section').scrollTop=$('article').scrollTop=0;
  $('nav [aria-current]')?.scrollIntoView({block:'nearest'});
}
function list() {
  const nav=$('nav'), scroll=nav.scrollTop;
  nav.replaceChildren();
  let section='';
  for(const card of filtered()) {
    if(stage(card)!==section) nav.append(node('h3',section=stage(card)));
    const b=node('button'), tags=node('span','','tagline');
    b.dataset.id=card.id;
    if(current===card) b.setAttribute('aria-current','step');
    tags.append(badge(card));
    if(card.optional) tags.append('If needed');
    if(['walk-inspect','walk-habitat'].includes(card.id)) tags.append('Inspect');
    if(['walk-paint','walk-protect'].includes(card.id)) tags.append('Paint');
    if(changed(card)) tags.append(' • Edited');
    b.append(node('span',number(card),'num'),tags,node('span',text(heading(card))||'Untitled','name'));
    b.onclick=()=>{select(card); $('nav [aria-current]')?.focus({preventScroll:true});};
    nav.append(b);
  }
  nav.scrollTop=scroll;
  for(const b of document.querySelectorAll('#filters button')) b.setAttribute('aria-pressed',String(filter===b.textContent));
  for(const b of document.querySelectorAll('#stages button')) b.classList.toggle('current',+b.textContent===current?.stage);
}
function details(title,words) {
  const d=node('details');
  d.append(node('summary',title),node('p',words));
  return d;
}
function draw() {
  $('#fields').replaceChildren();
  $('#variant').hidden=!current;
  $('article').hidden=!current;
  $('#context').textContent=current?.context||'Choose All to continue reviewing the tutorial.';
  $('#position').replaceChildren();
  if(!current) {$('#title').textContent='No changed cards';return;}
  $('#position').append(badge(current),node('span',stage(current)+' · '+number(current)+' / '+cards.length,'kicker'));
  const selectBox=$('#variant');
  selectBox.replaceChildren();
  for(const [i,g] of current.groups.entries()) selectBox.add(new Option(g.name,String(i)));
  selectBox.selectedIndex=group;
  const entries=current.groups[group].entries;
  for(const [i,{key,role}] of entries.entries()) {
    const field=fields[key], area=node('textarea'), label=node('label');
    area.id='edit-'+key;
    area.value=text(key);
    area.rows=1;
    label.htmlFor=area.id;
    const siblings=entries.filter(e=>e.role===role);
    const title=field.objective?'Walk instruction':role==='Why'?'Why does this matter?':role;
    label.textContent=title+(siblings.length>1?' · '+(siblings.indexOf(entries[i])+1)+' of '+siblings.length:'');
    const count=node('small','','meta');
    const error=node('small','','error');
    const note=node('div');
    note.append(count,error);
    const parts=[label,area,note];
    if(field.edges) parts.push(node('small','Inserted automatically · '+field.edges.join('…')));
    const others=uses[key].filter(c=>c!==current);
    if(others.length) parts.push(details('Shared with '+others.length+' other '+(others.length===1?'card':'cards'),others.map(name).join('\n')));
    const original=details('Original wording',field.original);
    parts.push(original);
    $('#fields').append(...parts);
    function size() {
      area.style.height='auto';
      area.style.height=Math.min(210,area.scrollHeight+3)+'px';
      const issue=checkTokens(field,area.value);
      area.setAttribute('aria-invalid',String(!!issue));
      error.textContent=issue?' · '+issue:'';
      const lines=Math.round((area.scrollHeight-parseFloat(getComputedStyle(area).paddingTop)*2)/parseFloat(getComputedStyle(area).lineHeight));
      count.textContent=(field.objective?area.value.length+' / 120':[...area.value].length)+' characters · '+lines+(lines===1?' line':' lines')+(field.tokens.length?' · Keep '+field.tokens.map(t=>t.label).join(', '):'');
      original.hidden=!has(key);
    }
    size();
    area.onfocus=()=>{focusKey=key;renderPreview();};
    area.oninput=()=>{
      focusKey=key;
      if(area.value===field.original) delete edits[key]; else edits[key]=area.value;
      persist();
      size();
      if(filter==='Changed' && !changed(current)) select(filtered()[0]); else update();
    };
  }
}
function renderPreview() {
  const preview=$('#preview'), map=current.surface==='2D';
  const base=current.groups[0], selected=current.groups[group];
  const active=selected.entries.find(e=>e.key===focusKey)||selected.entries[0];
  const inCard=role=>['Heading','Body','Prompt','Why','Note','Button','Explore'].includes(role);
  // A list of alternative refusals, HUD captions or readings isn't a guide
  // card. Show the selected message alone, preserving its joined fragments.
  const replacesCopy=selected.replaces.includes('Body') || selected.replaces.includes('Prompt');
  const replacesControl=selected.replaces.includes('Button') && selected.entries.every(e=>inCard(e.role));
  const standalone=group && (!inCard(active.role) || !(replacesCopy || replacesControl));
  let lines=base.entries;
  if(standalone) {
    const fragments=['W340','W495','W71','C146','C138','G201_2','G202'];
    const sameRole=selected.entries.filter(e=>e.role===active.role);
    lines=fragments.includes(sameRole[0].key)?sameRole:[active];
  } else if(group) {
    lines=[...base.entries.filter(e=>!selected.replaces.includes(e.role)),...selected.entries.filter(e=>inCard(e.role))];
  }
  $('#scope').textContent=standalone && lines.length<selected.entries.length?'Showing one message. Select another field to preview it.':'';
  const parts={};
  for(const {role,key} of lines) {
    const [before,after]=fields[key].edges||['',''];
    (parts[role]??=[]).push(before+text(key)+after);
  }
  const read=role=>(parts[role]||[]).join('').trim();
  const canKey=current.id==='walk-rival'?'X':current.id==='walk-protect'||current.id==='walk-habitat'?'H':'C';
  function sample(s) {
    return s.replace(/\{(?:blue|white|orange) can prompt\}/g,()=>text(selected.name==='Can already equipped'?'G125':'G125_2'))
      .replaceAll('{key}',()=>canKey).replaceAll('{return button}',()=>text('G53'))
      .replaceAll('{half}',()=>current.id==='rack1-framework'?'first':'second');
  }
  preview.className=map?'map':'';
  preview.replaceChildren();
  const stageLabel=current.groups.find(g=>g.name==='Stage menu')?.entries.find(e=>e.role==='Label');
  const progress=current.progress;
  const stepText=progress?' · '+text('C152').replace('{step}',String(progress.step))+progress.total:'';
  const banner=map?(stageLabel?text(stageLabel.key)+stepText:'Stage '+current.stage):text('H497')+text(current.stage===1?(current.act===1?'H502_2':'H502'):['','','H499','H500','H501'][current.stage]);
  if(!standalone) preview.append(node('div',banner,'eyebrow'));
  if(current.id==='walk-half' && parts.Body) {
    const [intro,crops,rivals,habitat,where]=parts.Body;
    if(where) parts.Body=[intro,'\n• '+crops,'\n• '+rivals,'\n• '+habitat,where];
  }
  for(const role of ['Heading','Body','Prompt','Why','Note','Button','Explore']) {
    if(read(role)) {
      if(role==='Why') preview.append(node('div',text(map?'C154':'H52'),'whyLabel'));
      const content=sample(read(role));
      const block=node('div',content,role);
      if(map && ['Body','Why'].includes(role)) {
        const paragraphs=content.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
        block.replaceChildren(...paragraphs.map(p=>node('p',p)));
      }
      preview.append(block);
    }
    delete parts[role];
  }
  if(!standalone && !map && !parts.Hint) {
    const hints=current.groups.find(g=>g.name==='Guide heading and hints');
    const key=hints.entries.find(e=>e.role==='Hint').key;
    preview.append(node('div',text(current.id==='walk-lower'?'H47':key),'Hint'));
  }
  for(const [role,values] of Object.entries(parts)) preview.append(node('div',values.join(''),'extra '+role));
  const narrow=innerWidth<1600;
  const height=map?innerHeight-(narrow?132:160):narrow?716:738;
  const count=[...preview.children].reduce((n,el)=>{
    const style=getComputedStyle(el);
    return n+Math.round((el.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom))/parseFloat(style.lineHeight));
  },0);
  const tooLong=preview.offsetHeight>height || preview.scrollWidth>preview.clientWidth;
  $('#fit').textContent=tooLong?'Too long · '+(map?'card would scroll':'copy may be clipped'):'Fits the estimated card';
  $('#fit').className=tooLong?'error':'';
  $('#measure').textContent=[...preview.innerText].length+' characters · '+count+' lines · '+preview.offsetHeight+' / '+height+' px';
}
function update() {
  list();
  const items=filtered(), position=items.indexOf(current), total=cards.filter(changed).length;
  $('#count').textContent=total+' changed '+(total===1?'card':'cards');
  $('#save').textContent=canSave?(total?'Draft saved locally':'Local draft'):'Not saved · Export before closing';
  $('#save').className=canSave?'':'error';
  $('#previous').disabled=position<1;
  $('#next').disabled=position<0||position===items.length-1;
  $('#reset').disabled=!current||!changed(current);
  $('#export').disabled=!total||!!invalid();
  $('#copy').disabled=!total;
  const issue=invalid();
  $('#status').textContent=issue?'Fix '+(fields[issue].objective?'walk instruction':'placeholders')+' on '+name(cards.find(c=>c.id===fields[issue].cardId)):items.length+' cards shown · Shared wording changes everywhere it appears.';
  if(!current) return;
  $('#title').textContent=text(heading(current))||'Untitled';
  for(const [i,g] of current.groups.entries()) $('#variant').options[i].textContent=g.name+(g.entries.some(e=>has(e.key))?' • Edited':'');
  renderPreview();
}
for(const label of ['All','3D Walk','2D Map','Changed']) {
  const b=node('button',label);
  b.onclick=()=>{filter=label;select(filtered()[0]);};
  $('#filters').append(b);
}
for(const i of [1,2,3,4]) {
  const b=node('button',String(i));
  b.setAttribute('aria-label','Stage '+i);
  b.onclick=()=>{
    if(!filtered().some(c=>c.stage===i)) filter='All';
    select(filtered().find(c=>c.stage===i));
  };
  $('#stages').append(b);
}
$('#variant').onchange=e=>select(current,+e.target.value);
$('#previous').onclick=()=>select(filtered()[filtered().indexOf(current)-1]);
$('#next').onclick=()=>select(filtered()[filtered().indexOf(current)+1]);
$('#reset').onclick=()=>{
  const keys=[...keysOf(current)].filter(has);
  if(keys.some(k=>uses[k].length>1)&&!confirm('Reset shared wording on every card that uses it too?')) return;
  for(const key of keys) delete edits[key];
  persist();select(filtered().includes(current)?current:filtered()[0]);
};
$('#all').onclick=()=>{
  if(conflict || !confirm('Discard all changes, including any older draft in this browser?')) return;
  edits={};canSave=true;warning('');persist();filter='All';select(cards[0]);
};
$('#export').onclick=()=>{
  const blob=new Blob([JSON.stringify(bundle(data,edits),null,2)+'\n'],{type:'application/json'});
  const a=node('a');
  a.href=URL.createObjectURL(blob);
  a.download='scenario-1-copy.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
$('#copy').onclick=async()=>{
  const summary=Object.keys(edits).map(key=>{
    const f=fields[key], card=uses[key][0];
    const role=card.groups.flatMap(g=>g.entries).find(e=>e.key===key).role;
    return [surface(card)+' · '+stage(card)+' · '+name(card)+' · '+role,
      'Before: '+f.original,'After: '+text(key),uses[key].length>1?'Also on cards '+uses[key].slice(1).map(number).join(', '):''].filter(Boolean).join('\n');
  }).join('\n\n');
  try {await navigator.clipboard.writeText(summary);$('#status').textContent='Summary copied.';}
  catch {$('#summary').value=summary;$('dialog').showModal();$('#summary').select();}
};
window.onresize=()=>{if(current) renderPreview();};
restore();
select(current);
