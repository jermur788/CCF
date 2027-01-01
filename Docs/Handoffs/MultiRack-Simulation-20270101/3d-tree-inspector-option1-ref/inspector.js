'use strict';
const $ = selector => document.querySelector(selector);
const trees = [
  ['Clean Crop Tree','Rack 1 · Tree 99','Sitka spruce','crop','sitka-spruce-crop',['23.2','16.4','1.9'],'Class A','Dominant','Straight trunk'],
  ['Tree 122 · Habitat','Rack 1 · Tree 122','Sitka spruce','habitat','sitka-spruce-habitat',['21.0','15.0','2.0'],'Class C','Co-dominant','Coarse branching'],
  ['Long labels','Rack 12 · Tree 145','European beech','fell','beech-coarse',['126.7','38.3','12.5'],'Class C','Subdominant','Coarse branching'],
  ['Two traits','Rack 12 · Tree P12345','European beech','fell','beech-woodland',['126.7','38.3','12.5'],'Class C','Co-dominant','Coarse branching and forked trunk'],
  ['Not assessed','Rack 1 · Tree 84','Sitka spruce','none','sitka-spruce-woodland',['18.5','13.2','1.7'],null,null,'Form not assessed'],
  ['Standing dead','Rack 1 · Tree 37','Sitka spruce','none',null,['27.4','11.5','—'],null,null,'Standing dead']
];
const statusText={crop:'C  ·  Crop Tree',habitat:'H  ·  Habitat Tree',fell:'X  ·  Approved to fell',none:'No mark'};
const titles=['Current card','Matching tiles','Rows & trait pills','Field card'];
const captions=[
  'Trunk form, crown and traits share one line of text that wraps as needed.',
  'A second row gives each observation its own tile beneath the measurements.',
  'Two ruled rows align the values. Each trait has its own pill.',
  'A recessed panel groups the form and crown above a separate line for traits.'
];
const canTop={720:372,1080:558};
let selected=1, option=2, resolution=innerWidth>=1600?1080:720, full=false, scene=false;
const zoom=()=>resolution/900;
const percent=n=>+(n*100).toFixed(1)+'%';
const options=list=>list.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('');
const buttons=(list,current)=>list.map((t,i)=>'<button data-id="'+i+'" aria-pressed="'+(i===current)+'">'+t+'</button>').join('');
function facts(i,stem,crown,note){
  if(!i) return '<div class="flow">'+(stem?'<span>Trunk form</span><strong>'+stem+'</strong><span>· Crown</span><strong>'+crown+'</strong><span>· '+note+'</span>':'<span>'+note+'</span>')+'</div>';
  const pills=note==='Straight trunk'?['Clean']:note.split(' and ').map(t=>t[0].toUpperCase()+t.slice(1));
  const field='<div class="fieldhead">Form &amp; Traits</div>';
  const state='<div class="state"><span class="label">Assessment</span><strong>'+note+'</strong></div>';
  const row=(k,v)=>'<div class="spec"><span>'+k+'</span>'+v+'</div>';
  const strong=t=>'<strong>'+t+'</strong>';
  if(!stem){
    if(i===1)return state;
    if(i===2)return '<div class="rows">'+row('Assessment','<div class="chips">'+strong(note)+'</div>')+'</div>';
    return '<div class="inset">'+field+state+'</div>';
  }
  if(i===1)return '<div class="strip second">'+['Trunk form','Crown','Traits'].map((k,j)=>'<div class="tile"><span class="label">'+k+'</span>'+strong([stem,crown,pills.join('<br>')][j])+'</div>').join('')+'</div>';
  if(i===2)return '<div class="rows">'+row('Trunk form',strong(stem))+row('Crown position',strong(crown))+row('Traits','<div class="chips">'+pills.map(strong).join('')+'</div>')+'</div>';
  return '<div class="inset">'+field+'<div class="split"><div>Trunk form'+strong(stem)+'</div><div>Crown'+strong(crown)+'</div></div><div class="traitline"><span>Traits</span>'+strong(note)+'</div></div>';
}
function card(i){
  const [,name,species,mark,pic,values,stem,crown,note]=trees[selected];
  const portrait=pic?'<img alt="" class="portrait" src="portraits/'+pic+'.png">':'';
  const stats=['DBH','Height','Crown radius'].map((k,j)=>'<div class="tile"><span class="label">'+k+'</span><div class="value">'+values[j]+(values[j]==='—'?'':'<span class="unit">'+['cm','m','m'][j]+'</span>')+'</div></div>').join('');
  return '<div class="card"><div class="profile">'+portrait+'<div class="identity"><div class="kicker">'+species+' · '+(pic?'Living':'Standing dead')+'</div><div class="name">'+name+'</div><div class="chip '+mark+'">'+statusText[mark]+'</div></div><button class="close" aria-label="Close preview"><b>'+(selected===3?'Esc':'E')+'</b> Close</button></div><div class="strip stats">'+stats+'</div>'+facts(i,stem,crown,note)+'</div>';
}
function measures(el){
  const h=parseFloat(getComputedStyle(el).height);
  return [Math.round(468*zoom()),Math.round(h*zoom()),Math.floor(canTop[resolution]-(62+h)*zoom()+.00001)];
}
function compare(){
  scene=false;
  $('#wood').hidden=true;$('main').hidden=false;
  $('#resolution').innerHTML=buttons(['720p','1080p'],resolution===720?0:1);
  $('#cases').innerHTML=buttons(trees.map(t=>t[0]),selected);
  $('#comparison').innerHTML=titles.map((title,i)=>'<article><div class="tag">'+(i?'Option 0'+i:'Baseline')+'</div><h2>'+title+'</h2><div class="frame">'+card(i)+'</div><div class="measure"></div><p class="caption">'+captions[i]+'</p><button class="launch" aria-label="View '+title+' in woodland">View in woodland <span aria-hidden="true">↗</span></button></article>').join('');
  const frames=[...document.querySelectorAll('.frame')];
  const fit=frames[0].getBoundingClientRect().width/468;
  const max=Math.max(...frames.map(f=>parseFloat(getComputedStyle(f.firstChild).height)));
  frames.forEach((f,i)=>{
    const el=f.firstChild;
    el.style.transform='scale('+fit+')';
    f.style.height=fit*max+'px';
    const [w,h,g]=measures(el);
    f.nextElementSibling.innerHTML='<span>'+w+' × '+h+' px</span><b>'+g+' px clearance</b>';
    f.onclick=f.parentElement.querySelector('.launch').onclick=()=>show(i);
    el.querySelector('.close').onclick=e=>{
      e.stopPropagation();
      el.hidden=true;
      const restore=document.createElement('button');
      restore.textContent='Show card';
      restore.onclick=event=>{event.stopPropagation();restore.remove();el.hidden=false};
      f.append(restore);
    };
  });
  $('#scale').textContent=resolution+'p · Cards shown at '+percent(fit/zoom())+' of game size';
}
function show(i){
  scene=true;option=i;
  $('main').hidden=true;$('#wood').hidden=false;$('#bar').hidden=false;
  $('#which').value=i;$('#tree').value=selected;$('#size').value=resolution;
  const width=resolution*16/9;
  const fit=full?1:Math.min(1,innerWidth/width,innerHeight/resolution);
  Object.assign($('#stage').style,{width:width*fit+'px',height:resolution*fit+'px',marginTop:Math.max(0,(innerHeight-resolution*fit)/2)+'px'});
  const screen=$('#screen');
  Object.assign(screen.style,{width:'1600px',height:'900px',backgroundImage:'url(existing-spray-can-hand-'+width+'x'+resolution+'.png)',transform:'scale('+fit*zoom()+')'});
  screen.innerHTML=card(i);
  screen.querySelector('.close').onclick=compare;
  const [w,h,g]=measures(screen.firstChild);
  $('#zoom').textContent=full?'Fit':'1:1';
  $('#readout').textContent=percent(fit)+'  ·  '+w+' × '+h+' px  ·  '+g+' px clear';
  $('#wood').scrollTo(0,0);
}
$('#tree').innerHTML=options(trees.map(t=>t[0]));
$('#which').innerHTML=options(titles.map((t,i)=>i?'0'+i+'  '+t:t));
$('#cases').onclick=e=>{if(e.target.matches('button')){selected=+e.target.dataset.id;compare();$('#cases button[aria-pressed=true]').focus({preventScroll:true})}};
$('#resolution').onclick=e=>{if(e.target.matches('button')){resolution=+e.target.dataset.id?1080:720;compare();$('#resolution button[aria-pressed=true]').focus({preventScroll:true})}};
$('#open').onclick=()=>show(option);
$('#back').onclick=compare;
$('#which').onchange=e=>show(+e.target.value);
$('#tree').onchange=e=>{selected=+e.target.value;show(option)};
$('#size').onchange=e=>{resolution=+e.target.value;show(option)};
$('#zoom').onclick=()=>{full=!full;show(option)};
$('#hide').onclick=()=>{$('#bar').hidden=true};
$('#stage').onclick=()=>{$('#bar').hidden=false};
addEventListener('keydown',e=>{
  if(!scene)return;
  if(e.key==='Escape'||(e.key.toLowerCase()==='e'&&selected!==3))compare();
  if(e.key.toLowerCase()==='h')$('#bar').hidden=!$('#bar').hidden;
});
const refresh=()=>scene?show(option):compare();
addEventListener('resize',refresh);
compare();
document.fonts.ready.then(refresh);
