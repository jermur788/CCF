import assert from 'node:assert/strict';
import { writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { lab, withPage, withServer, makeScratch, pause } from '../tutorial-flow-fix/harness.mjs';

const before = process.argv.includes('--before');
const output = join(lab, '../../Docs/Handoffs/MultiRack-Simulation-20261228/quote-and-copy-editor');
const scratch = await makeScratch();
try {
  await withServer(scratch, 'quote', async url => {
    for (const width of [1280,1920]) {
      await withPage(scratch, width, width*9/16, 'q'+width, url, async p => {
        await p.wait(`document.querySelector("#intro-screen")?.open && document.querySelector('[data-intro-art="0"]')?.naturalWidth`);
        await p.js('document.fonts.ready.then(()=>true)');
        await pause(900);
        for (const screen of ['title','loading']) {
          if (screen === 'loading') {
            // Show the production loading screen in its 3D transition state without starting a walk.
            await p.js(`(async()=>{
              document.querySelector('#intro-screen').close();
              (await import('./multi/intro/intro.js')).showLoadingScreen('Opening the woodland in 3D…','walk');
            })()`);
            await p.wait("document.querySelector('#opening-veil .art').naturalWidth > 0");
            await pause(500);
          }
          const prefix = screen === 'title' ? '#intro-screen' : '#opening-veil';
          const rects = await p.js(`(()=>{
            const root=document.querySelector('${prefix}'), q=root.querySelector('figure');
            const box=q.getBoundingClientRect(), backing=getComputedStyle(q,'::before');
            const r=${before}?box:new DOMRect(box.x+parseFloat(backing.left),box.y+parseFloat(backing.top),parseFloat(backing.width),parseFloat(backing.height));
            if(!q.checkVisibility() || !q.innerText.includes('silviculturist') || r.x<0 || r.y<0 || r.right>innerWidth || r.bottom>innerHeight) throw Error('missing or clipped quote');
            window.checkClash=()=>[...document.querySelectorAll('.title0,.title-load,progress,[data-intro-next],#walk-dialog')].filter(n=>{
              const a=n.getBoundingClientRect();
              return n.checkVisibility() && a.right>r.left && a.left<r.right && a.bottom>r.top && a.top<r.bottom
            }).map(n=>n.outerHTML.slice(0,80));
            return [...q.children].map(n=>[n.getBoundingClientRect().toJSON(),getComputedStyle(n).color.match(/\\d+/g).map(Number)])
          })()`);
          assert.deepEqual(await p.js('checkClash()'),[]);
          const capture = async options => (await p.cdp.send('Page.captureScreenshot',options)).data;
          const name = [before?'before':'after',screen,width].join('-');
          await writeFile(join(output,name+'.webp'),Buffer.from(await capture({format:'webp',quality:76}),'base64'));
          await p.js(`
            for(const n of document.querySelector('${prefix} figure').children){n.style.color='transparent'; n.style.textShadow='none';
              if(getComputedStyle(n).color!=='rgba(0, 0, 0, 0)' || getComputedStyle(n).textShadow!=='none') throw Error('Text still painted')}`);
          const png=await capture({format:'png'});
          const ratios=await p.js(`(async()=>{
            const img=new Image(); img.src='data:image/png;base64,${png}'; await img.decode();
            const c=document.createElement('canvas'); c.width=img.width;c.height=img.height;
            const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
            function lum(r,g,b){
              const f=n=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4;
              return .2126*f(r)+.7152*f(g)+.0722*f(b)
            }
            return ${JSON.stringify(rects)}.map(([r,rgb])=>{
              const d=ctx.getImageData(r.x,r.y,r.width,r.height).data, bg=[];
              for(let i=0;i<d.length;i+=4) bg.push(lum(d[i],d[i+1],d[i+2]));
              bg.sort((a,b)=>b-a);
              return [bg[Math.floor(bg.length*.01)],bg[0]].map(v=>+((lum(...rgb)+.05)/(v+.05)).toFixed(3))
            })
          })()`);
          console.log(name,'quote, credit [p99, max background]',ratios);
          if(!before) assert.ok(ratios.flat().every(n=>n>=4.5));
          if(screen==='loading') {
            await p.js(`document.querySelector('#walk-status').textContent='Starting your walk…';document.querySelector('#walk-dialog').showModal()`);
            assert.deepEqual(await p.js('checkClash()'),[]);
          }
        }
      },scratch,{webgl:true});
    }
  });
} finally { await rm(scratch,{recursive:true,force:true}); }
