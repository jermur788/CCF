// U12 — tests/shared/intro-opening.mjs against a mock CDP page (no browser).
// The helper must close the Opening Introduction the way a player does: CDP mouse clicks on the visible page's real
// Continue / Next / Next / Begin buttons (opening title = page 0, then pages 1-3), then wait for the dialog to be closed with
// data-intro-active="false". It must also still close an older three-page intro (pages 1-3). It must never run
// page internals (no import(), no dialog.close(), no element.click(), no dataset writes). Also: late-appearing intro, no
// intro, an intro that ignores clicks (clear error, no hang), and the slice driver wiring (waitWoodlandReady uses the helper
// and bootstraps a blank start through the standard woodland/new path; the production intro module is unchanged).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// Pages are numbered first..last like the real data-intro-page attributes; Begin is only on the last page.
function mockPage({ openAfterPolls = 0, present = true, reactive = true, first = 0, pages = 4 } = {}) {
  const last = first + pages - 1;
  const st = { present, open: false, introActive: present ? 'true' : null, page: first, polls: 0, ready: 'complete' };
  const expressions = [];
  const clicks = [];
  const rectFor = (page) => ({ x: 200 + page * 100, y: 900, w: 96, h: 40 });
  return {
    st, expressions, clicks,
    async send(method, params) {
      if (method === 'Runtime.evaluate') {
        expressions.push(params.expression);
        if (params.expression.startsWith('/*intro-state*/')) {
          st.polls += 1;
          if (st.present && !st.open && st.introActive === 'true' && st.polls > openAfterPolls) st.open = true;
          return { result: { value: JSON.stringify({ present: st.present, open: st.open, introActive: st.introActive, introShown: st.present ? 'true' : null,
            page: st.open ? String(st.page) : null, pages, ready: st.ready }) } };
        }
        const m = /^\/\*intro-button:(next|begin)\*\//.exec(params.expression);
        if (m) {
          const want = st.page >= last ? 'begin' : 'next';
          if (!st.open || m[1] !== want) return { result: { value: null } };
          const r = rectFor(st.page);
          return { result: { value: JSON.stringify({ x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h, page: String(st.page) }) } };
        }
        throw new Error('unexpected evaluate: ' + params.expression.slice(0, 80));
      }
      if (method === 'Input.dispatchMouseEvent') {
        clicks.push({ type: params.type, x: params.x, y: params.y, page: st.page });
        if (params.type === 'mouseReleased' && reactive && st.open) {
          const r = rectFor(st.page);
          const hit = params.x >= r.x && params.x <= r.x + r.w && params.y >= r.y && params.y <= r.y + r.h;
          if (hit && st.page < last) st.page += 1;
          else if (hit) { st.open = false; st.introActive = 'false'; }
        }
        return {};
      }
      throw new Error('unexpected CDP method ' + method);
    },
  };
}

const internals = /import\s*\(|\.close\s*\(|\.click\s*\(|dispatchEvent|dataset\.\w+\s*=|showModal|initIntro|localStorage/;

// 1. Open intro (opening title + three pages): Continue, Next, Next, Begin through real mouse input.
{
  const p = mockPage();
  const r = await dismissIntroOpening(p, { pollMs: 1 });
  const released = p.clicks.filter((c) => c.type === 'mouseReleased');
  ok(r.shown && r.dismissed && r.clicks === 4 && JSON.stringify(r.pages) === '["0","1","2","3"]' && !p.st.open && p.st.introActive === 'false',
    `open intro dismissed: 4 clicks over pages ${JSON.stringify(r.pages)}, dialog closed, data-intro-active="false"`);
  ok(released.length === 4 && released.map((c) => c.page).join(',') === '0,1,2,3' &&
    p.clicks.filter((c) => c.type === 'mousePressed').length === 4 && p.clicks.filter((c) => c.type === 'mouseMoved').length === 4,
    'each step is a real CDP mouse move + press + release on the visible page button');
  ok(p.expressions.every((e) => !internals.test(e)), 'the helper never calls page internals (read-only DOM queries only)');
}
// 1b. An older three-page intro (pages 1-3, no opening title) is still closed: the helper reads the page's own buttons.
{
  const p = mockPage({ first: 1, pages: 3 });
  const r = await dismissIntroOpening(p, { pollMs: 1 });
  ok(r.shown && r.dismissed && r.clicks === 3 && JSON.stringify(r.pages) === '["1","2","3"]' && !p.st.open,
    `three-page intro dismissed too: 3 clicks over pages ${JSON.stringify(r.pages)}`);
}
// 2. Intro that opens a little after navigation.
{
  const p = mockPage({ openAfterPolls: 5 });
  const r = await dismissIntroOpening(p, { pollMs: 1 });
  ok(r.shown && r.dismissed && r.clicks === 4 && p.st.polls > 5, 'late-opening intro is waited for, then dismissed');
}
// 3. No intro on the page.
{
  const p = mockPage({ present: false });
  const t0 = Date.now();
  const r = await dismissIntroOpening(p, { appearMs: 120, pollMs: 5 });
  ok(!r.shown && !r.dismissed && r.clicks === 0 && p.clicks.length === 0 && Date.now() - t0 < 2000, 'no intro: returns shown=false without clicking anything');
}
// 4. Intro that ignores clicks: a clear error instead of a hang.
{
  const p = mockPage({ reactive: false });
  let err = null;
  try { await dismissIntroOpening(p, { pollMs: 2, timeoutMs: 150 }); } catch (e) { err = e; }
  ok(err && /did not react to next on page 0/.test(err.message), `unresponsive intro fails fast with a clear reason (${err && err.message.slice(0, 60)})`);
}
// 5. Driver wiring and production intro unchanged.
{
  const here = dirname(fileURLToPath(import.meta.url));
  const driver = readFileSync(join(here, 'drive-view25d-slice.mjs'), 'utf8');
  const waitWoodland = driver.slice(driver.indexOf('async function waitWoodlandReady'), driver.indexOf('async function wait25DReady'));
  const menu = readFileSync(join(here, '../shared/start-menu.mjs'), 'utf8');
  const boot = menu.slice(menu.indexOf('export async function enterDefaultWoodland'));
  ok(/import \{ dismissIntroOpening \} from '\.\.\/shared\/intro-opening\.mjs'/.test(driver) &&
    /await dismissIntroOpening\(cdp\)/.test(waitWoodland) && /data-blank-start/.test(waitWoodland) &&
    /await enterDefaultWoodland\(cdp,/.test(waitWoodland) && /await closeStartMenuToWoodland\(cdp\)/.test(waitWoodland) &&
    /realClickId\(cdp, 'start-controls'\)[\s\S]+#view25d-host canvas[\s\S]+realClickId\(cdp, 'learn-open'\)[\s\S]+realClickId\(cdp, 'tutorial-menu-pause'\)/.test(boot),
    'slice driver dismisses the introduction, starts a blank stand through Controls and pauses the lesson on the rendered map');
  const introSrc = readFileSync(join(here, '../../src/Ui/multi/intro/intro.js'), 'utf8');
  ok(!/webdriver|__test|ccf-test|skipIntro|CCF_TEST/i.test(introSrc) && /dialog\.showModal\(\)/.test(introSrc),
    'production intro module carries no test bypass and still opens the dialog on every load');
}
console.log(`INTRO-OPENING-HELPER PASS: ${passed} assertions`);
