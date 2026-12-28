import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withPage,until} from '../../MultiRackSitkaP1Lab/tests/tutorial-flow-fix/harness.mjs';
import {catalog} from '../catalog.mjs';
import {bundle} from '../changes.mjs';

const scratch=await mkdtemp(join(tmpdir(),'ed-'));
const url=new URL('../index.html',import.meta.url).href;
const output=new URL('../../../Docs/Handoffs/MultiRack-Simulation-20261228/quote-and-copy-editor/',import.meta.url);
const data=await catalog();
try {
  for(const width of [1280,1920]) {
    const dir=join(scratch,'downloads'+width);
    await withPage(scratch,width,width*9/16,'edit'+width,url,async p=>{
      const send=p.cdp.send;
      const wait=()=>p.wait("document.querySelector('#edit-A9_2')",'first card',5000);
      const photo=async surface=>{
        const {data}=await send('Page.captureScreenshot',{format:'webp',quality:85});
        await writeFile(new URL('editor-'+surface+'-'+width+'.webp',output),Buffer.from(data,'base64'));
      };
      async function edit(key,text) {
        await p.click('#edit-'+key);
        await p.js('document.activeElement.select()');
        await send('Input.insertText',{text});
      }
      const reload=async()=>{
        const count=p.cdp.events.filter(e=>e.method==='Page.loadEventFired').length;
        await send('Page.reload');
        await until(()=>p.cdp.events.filter(e=>e.method==='Page.loadEventFired').length>count,'reload');
        await wait();
      };
      await wait();
      await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
      assert.deepEqual(await p.js("[...document.querySelectorAll('nav button')].map(b=>b.dataset.id)"),data.cards.map(c=>c.id));
      assert.ok(await p.js('document.documentElement.scrollWidth<=innerWidth'));
      const scan=await p.js(`(()=>{
        const flags=[];
        let views=0;
        for(current of cards) for(group=0;group<current.groups.length;group++) {
          for(const {key} of current.groups[group].entries) {
            focusKey=key;
            renderPreview();
            if(document.querySelector('#fit').textContent.includes('Too long')) flags.push(current.id+'/'+key);
            views++;
          }
        }
        select(cards[0]);
        return {flags,views};
      })()`,{timeoutMs:20000});
      assert.deepEqual(scan.flags,[]);
      for(const value of ['x'.repeat(121),'two\nlines']) {
        await edit('A9_2',value);
        assert.ok(await p.js("document.querySelector('#export').disabled && document.querySelector('#fields .error').textContent.includes('1–120')"));
      }
      await p.click('#reset');
      await p.click('[data-id="walk-welcome"]');
      await photo('walk');
      const edits={G113:'Keep <a> & compare "crowns"',A56_3:'Check the map before walking.'};
      await edit('G113',edits.G113);
      assert.equal(await p.js("document.querySelector('#preview .Heading').textContent"),edits.G113);
      await p.click('#filters button:nth-child(3)');
      await p.click('[data-id="look-around"]');
      await photo('map');
      await edit('A57','First\nSecond\n\nThird');
      assert.deepEqual(await p.js("[...document.querySelectorAll('#preview .Body p')].map(e=>e.innerText)"),['First Second','Third']);
      await p.click('#reset');
      await edit('A56_3',edits.A56_3);
      assert.equal(await p.js("document.querySelector('#preview .Heading').textContent"),edits.A56_3);
      await reload();
      await p.click('[data-id="walk-welcome"]');
      assert.equal(await p.js("document.querySelector('#edit-G113').value"),edits.G113);
      await p.click('#filters button:last-child');
      assert.deepEqual(await p.js("[...document.querySelectorAll('nav button')].map(b=>b.dataset.id)"),['walk-welcome','look-around']);
      await p.click('#next');
      assert.equal(await p.js("document.querySelector('#edit-A56_3').value"),edits.A56_3);
      await p.click('#export');
      const json=await until(async()=>JSON.parse(await readFile(join(dir,'scenario-1-copy.json'),'utf8')),'download',5000);
      assert.deepEqual(json,bundle(data,edits));
      await p.click('#copy');
      const summary=await p.js("navigator.clipboard.readText()");
      for(const [key,value] of Object.entries(edits)) assert.ok(summary.includes(value)&&summary.includes(data.fields[key].original));
      await p.js("document.querySelector('dialog').close()");
      await p.click('#filters button:first-child');
      await p.click('[data-id="walk-welcome"]');
      await edit('G116_3','No value');
      assert.ok(await p.js("document.querySelector('#export').disabled && !!document.querySelector('[aria-invalid=true]')"));
      await edit('G116_3','{tree name} '+'long '.repeat(400));
      assert.ok(await p.js("document.querySelector('#fit').textContent.includes('Too long')"));
      await p.click('#reset');
      assert.equal(await p.js("document.querySelector('#count').textContent"),'1 changed card');
      await p.click('#stages button:nth-child(3)');
      assert.ok(await p.js("document.querySelector('#position').textContent.includes('Stage 3')"));
      await p.click('#filters button:nth-child(2)');
      await p.click('[data-id="walk-own"]');
      await edit('G110','Shared spacing note');
      await p.click('[data-id="walk-another"]');
      assert.ok(await p.js("document.querySelector('#preview').textContent.includes('Shared spacing note')"));
      await p.click('[data-id="walk-rival"]');
      await p.js("const selectVersion=document.querySelector('#variant'); selectVersion.selectedIndex=2; selectVersion.dispatchEvent(new Event('change'))");
      assert.ok(await p.js("document.querySelector('#preview').textContent.includes('no available rival')"));
      await p.js("select(current,current.groups.findIndex(g=>g.name==='Plan rejects mark'))");
      await p.click('#edit-J408_2');
      assert.equal(await p.js("document.querySelector('#preview').innerText"),data.fields.J408_2.original);
      const reset=p.click('#all');
      await until(()=>p.cdp.events.some(e=>e.method==='Page.javascriptDialogOpening'),'reset confirmation');
      await send('Page.handleJavaScriptDialog',{accept:true});
      await reset;
      assert.equal(await p.js("document.querySelector('#count').textContent"),'0 changed cards');
      // Start a real second file tab on the same draft, then edit the older
      // tab. Its own work stays exportable, the newer stored draft survives.
      const {targetId}=await send('Target.createTarget',{url,background:true});
      try {
        const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:false});
        let sequence=0;
        async function second(method,params) {
          const id=++sequence;
          await send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({method,params,id})});
          const packet=await until(()=>p.cdp.events.find(e=>e.method==='Target.receivedMessageFromTarget' &&
            e.params.sessionId===sessionId && JSON.parse(e.params.message).id===id),'other tab');
          const reply=JSON.parse(packet.params.message);
          assert.ok(!reply.error && !reply.result.exceptionDetails);
          return reply.result;
        }
        await until(async()=>(await second('Runtime.evaluate',{expression:"!!document.querySelector('#edit-A9_2')"})).result.value,'other editor');
        await second('Runtime.evaluate',{expression:"document.querySelector('#edit-A9_2').focus();document.activeElement.select()"});
        await second('Input.insertText',{text:'Saved in the newer tab'});
        await p.wait("document.querySelector('#alert').textContent.includes('Another tab')",'draft conflict',5000);
        await edit('A9_2','Older local edit');
        assert.ok(await p.js("document.querySelector('#all').disabled && !document.querySelector('#export').disabled"));
        await reload();
        assert.equal(await p.js("document.querySelector('#edit-A9_2').value"),'Saved in the newer tab');
      } finally {await send('Target.closeTarget',{targetId});}
      await p.js(`localStorage.setItem('ccf.scenario1.tutorial.draft',JSON.stringify({edits:{G113:{text:'Stale',original:'Old'}}}))`);
      await reload();
      assert.ok(await p.js("!document.querySelector('#alert').hidden && document.querySelector('#edit-A9_2').value!=='Stale' && !Object.keys(edits).length"));
      await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})"});
      await reload();
      await edit('A9_2','Transient');
      assert.ok(await p.js("document.querySelector('#save').textContent.includes('Not saved') && !document.querySelector('#export').disabled"));
      assert.deepEqual(p.problems(),[]);
      assert.equal(p.cdp.events.filter(e=>e.method==='Network.requestWillBeSent' && e.params.request.url!==url).length,0);
      console.log(width,scan.views,'views, PASS two tabs, paragraphs, order, edits, preview, reload, JSON, summary, limits, reset, filters, stale + blocked storage, no errors or external requests');
    },scratch,{beforeNavigate:async cdp=>{
      await cdp.send('Browser.grantPermissions',{permissions:['clipboardReadWrite','clipboardSanitizedWrite']});
    }});
  }
} finally {await rm(scratch,{recursive:true,force:true});}
