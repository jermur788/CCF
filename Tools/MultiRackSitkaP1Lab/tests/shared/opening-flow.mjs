// The live way into Scenario 1 for the Playwright drivers, checked at each stop:
//   introduction pages 0–2 → Starting Menu → Start Scenario 1 → Scenario 1 briefing → (optional 3D walk) →
//   Welcome to the Woodland Map → Step 1 look-around → Step 2 overhead-view → Step 3 the two readouts (stand-metrics) →
//   Step 4 "Check my marks" → Continue.
// One place to change when the opening changes again.
//
// CCF_OPENING_MUTANT=<name> serves the page with that stop removed. The run must then FAIL at the matching check:
//   no-briefing  Start goes straight into Scenario 1
//   no-welcome   the Woodland Map welcome is never due
//   no-check     the first press on "Check my marks" moves straight on, without checking the marks
// or covers the return toast with an opaque box, which must fail returnToast:
//   cover-click    the box takes the clicks
//   cover-through  the box lets clicks through, so no hit test can find it
import assert from 'node:assert/strict';
import { noOverflowExpr } from './chromium-boot.mjs';

const MUTANTS = {
  'no-briefing': ['/multi/main.js', 'openBriefing({ restart: false, discardConfirmed: Boolean(discard) });',
    'startGuidedScenario({ restart: false, discardConfirmed: Boolean(discard) });'],
  'no-welcome': ['/multi/tutorial/runner.js', 'progress.mapWelcomePending = true;\n    forgetWelcomeWording();', 'forgetWelcomeWording();'],
  'no-check': ['/multi/tutorial/lessons/01-reading-releasing.js', 'checkMarks: true,', ''],
};
const COVERS = { 'cover-click': 'auto', 'cover-through': 'none' };
const MUTANT = process.env.CCF_OPENING_MUTANT || '';
assert.ok(!MUTANT || Object.hasOwn(MUTANTS, MUTANT) || Object.hasOwn(COVERS, MUTANT), 'unknown opening mutant ' + MUTANT);

// Call before the first page.goto, with a Playwright page or browser context. Does nothing without CCF_OPENING_MUTANT.
// A break that no longer fits the source, or that never reaches the page, must not look like a caught one. The route handler
// only records that; throughIntroduction then fails the run, so the driver still closes its browser and server.
let mutantState = 'never served';
export async function applyOpeningMutant(target) {
  if (!MUTANT) return;
  if (Object.hasOwn(COVERS, MUTANT)) {
    await target.addInitScript(coverToast, COVERS[MUTANT]);
    mutantState = 'served';
    console.log('opening mutant', MUTANT, 'served');
    return;
  }
  const [file, from, to] = MUTANTS[MUTANT];
  mutantState = 'never served';
  await target.route(url => url.pathname.endsWith(file), async route => {
    const response = await route.fetch();
    const source = (await response.text()).replaceAll('\r\n', '\n');
    if (source.split(from).length !== 2) {
      mutantState = 'no longer matches ' + file;
      return route.fulfill({ response });
    }
    mutantState = 'served';
    await route.fulfill({ response, body: source.replace(from, () => to) });
    console.log('opening mutant', MUTANT, 'served in', file);
  });
}

// Runs in the page: a black box that follows the toast's place and hidden state on every frame.
function coverToast(pointerEvents) {
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;background:#000;z-index:2147483647;pointer-events:' + pointerEvents;
  cover.hidden = true;
  const follow = () => {
    const toast = document.querySelector('#walk-toast');
    if (toast && document.body) {
      if (!cover.isConnected) document.body.append(cover);
      cover.hidden = toast.hidden;
      const box = toast.getBoundingClientRect();
      for (const side of ['left', 'top', 'width', 'height']) cover.style[side] = box[side] + 'px';
    }
    requestAnimationFrame(follow);
  };
  follow();
}

const introPage = (page, n) => page.locator('[data-intro-page="' + n + '"]');
const appears = (locator, label, timeout = 45000) => locator.waitFor({ timeout }).catch(() => assert.fail(label));

// Pages 0–2, then the Starting Menu. The Scenario 1 briefing (page 3) must not be part of the introduction.
export async function throughIntroduction(page, { onPage, finish } = {}) {
  for (let n = 0; n <= 2; n++) {
    await appears(introPage(page, n), 'introduction page ' + n);
    if (MUTANT) assert.equal(mutantState, 'served', 'opening mutant ' + MUTANT + ' is not in the page: ' + mutantState);
    assert.equal(await introPage(page, 3).isVisible(), false, 'the Scenario 1 briefing is not part of the introduction');
    if (onPage) await onPage(n);
    if (n < 2) await introPage(page, n).locator('[data-intro-next]').click();
    else if (finish) await finish(introPage(page, n).locator('[data-intro-begin]'));
    else await introPage(page, n).locator('[data-intro-begin]').click();
  }
  await appears(page.locator('#start-menu'), 'the Starting Menu follows the introduction');
  assert.equal(await introPage(page, 3).isVisible(), false, 'the Scenario 1 briefing waits for Start Scenario 1');
}

// After Start (or a confirmed Restart): the briefing, then Begin. onBriefing runs while it is on screen, before anything starts.
export async function beginFromBriefing(page, { onBriefing } = {}) {
  const briefing = introPage(page, 3);
  await appears(briefing, 'Start Scenario 1 opens the Scenario 1 briefing', 10000);
  assert.equal(await page.locator('#intro-screen').getAttribute('aria-label'), 'Scenario 1 briefing');
  for (let n = 0; n <= 2; n++) assert.equal(await introPage(page, n).isVisible(), false, 'only the briefing page shows');
  const begin = briefing.locator('[data-briefing-begin]');
  assert.equal(await begin.innerText(), 'Begin Scenario 1');
  if (onBriefing) await onBriefing();
  await begin.click();
  await briefing.waitFor({ state: 'hidden' });
}

// Scenario 1 opens straight on its first card, "look around" (four stages, 2026-12-27: no welcome card in front of it, and no
// separate Overhead, readouts or "Check my marks" cards after it). Its Continue leads to choosing the first Crop Tree, or, when a
// walk brought marks back, to whatever is still to do: `next`. onCard runs while the first card is on screen.
export async function passFirstCard(page, { onCard, next = 'crop', useContinue = true } = {}) {
  await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
  const card = page.locator('#learn-step [data-tutorial-step-id]');
  await card.first().waitFor({ timeout: 60000 });
  assert.equal(await card.getAttribute('data-tutorial-step-id'), 'look-around', 'Scenario 1 opens on its first card');
  assert.equal(await page.locator('#tutorial-map-welcome').count(), 0, 'nothing stands in front of it');
  if (onCard) await onCard();
  if (useContinue) await page.locator('#tutorial-continue').click();
  await appears(page.locator('#learn-step [data-tutorial-step-id="' + next + '"]'), 'looking around leads to ' + next);
}

// Older drivers only: Scenario 1 has none of these cards now. The one-time "Welcome to the Woodland Map" card comes before Step 1.
// Then the two navigation cards (Sub-Job 2B, 2026-12-25):
// moving around, then Overhead. Ends on the card about the two figures at the top of the page (stand-metrics). onCard(id) runs
// while each navigation card is on screen.
export async function passMapWelcome(page, { onWelcome, onCard } = {}) {
  const start = page.locator('#tutorial-map-welcome-start');
  const firstStep = page.locator('#learn-step [data-tutorial-step-id]');
  await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
  await start.or(firstStep).first().waitFor({ timeout: 60000 });
  assert.ok(await start.isVisible(), 'the Woodland Map welcome comes before Step 1');
  assert.equal(await firstStep.count(), 0, 'Step 1 waits behind the welcome');
  assert.equal(await page.locator('#tutorial-step-prompt').innerText(), 'Welcome to the Woodland Map');
  if (onWelcome) await onWelcome();
  await start.click();
  await appears(page.locator('#learn-step [data-tutorial-step-id="look-around"]'), 'the welcome leads to Step 1');
  if (onCard) await onCard('look-around');
  await page.locator('#tutorial-continue').click();
  await appears(page.locator('#learn-step [data-tutorial-step-id="overhead-view"]'), 'moving around leads to Overhead');
  if (onCard) await onCard('overhead-view');
  await page.locator('#tutorial-continue').click();
  await appears(page.locator('#learn-step [data-tutorial-step-id="stand-metrics"]'), 'Overhead leads to the readouts');
}

// From the stand-metrics card (its button is a plain Continue) to the "Check my marks" card. There the first press checks the marks
// and says what it looked at, the second press moves on. Returns the check's text.
export async function checkMarksAndContinue(page, expected, { onChecked } = {}) {
  const button = page.locator('#tutorial-continue');
  const metrics = page.locator('#learn-step [data-tutorial-step-id="stand-metrics"]');
  if (await metrics.count()) {
    assert.equal(await button.innerText(), 'Continue', 'the readouts card has nothing to check');
    await button.click();
  }
  await appears(page.locator('#learn-step [data-tutorial-step-id="check-marks"]'), 'the readouts lead to Check my marks');
  const result = page.locator('[data-tutorial-mark-check]');
  assert.equal(await button.innerText(), 'Check my marks');
  assert.notEqual(await button.getAttribute('data-tutorial-check-marks'), null, 'the first press checks the marks');
  assert.equal(await result.count(), 0, 'nothing is checked yet');
  await button.click();
  await result.waitFor();
  const text = await result.innerText();
  if (expected) assert.match(text, expected, 'the check names the marks it looked at');
  assert.equal(await page.locator('#learn-step [data-tutorial-step-id="check-marks"]').count(), 1, 'checking stays on the card');
  assert.equal(await button.innerText(), 'Continue');
  if (onChecked) await onChecked();
  await button.click();
  return text;
}

// A hit test cannot see a box that lets clicks through, so look at the picture itself: with the letters, without them (only
// their colour goes, so nothing moves) and with them again. A pixel of a letter changes and comes back exactly alike. A
// moving map behind the toast does not do that, and under a cover nothing changes at all. Returns the characters that cannot
// be read. Every one needs its own pixels, so a cover over part of the text is found too.
// The first and third pictures show the toast exactly as the page made it, so text the page itself made invisible is found too.
// Letters are painted in the text fill colour, which follows the text colour unless the page sets it, so both go and come back.
const LETTER_CONTRAST = 64; // of 255, in the channel that changes most
const LETTER_PIXELS = 2; // a full stop at this text size has the fewest: 6
async function unreadCharacters(page, { box, letters }) {
  const clip = { x: Math.floor(box.left), y: Math.floor(box.top) };
  clip.width = Math.ceil(box.right) - clip.x;
  clip.height = Math.ceil(box.bottom) - clip.y;
  const picture = async () => (await page.screenshot({ clip, animations: 'allow', caret: 'initial' })).toString('base64');
  const pictures = [await picture()];
  const inline = await page.evaluate(() => {
    const { style } = document.querySelector('#walk-toast');
    const saved = ['color', '-webkit-text-fill-color'].map(name => [name, style.getPropertyValue(name), style.getPropertyPriority(name)]);
    for (const [name] of saved) style.setProperty(name, 'transparent', 'important');
    return saved;
  });
  try {
    pictures.push(await picture());
  } finally {
    await page.evaluate(saved => {
      const { style } = document.querySelector('#walk-toast');
      for (const [name, value, priority] of saved) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }, inline);
  }
  pictures.push(await picture());
  return page.evaluate(async ({ pictures, clip, letters, contrast, enough }) => {
    const [shown, blank, again] = await Promise.all(pictures.map(async picture => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(clip.width, clip.height).getContext('2d');
      canvas.drawImage(image, 0, 0);
      return canvas.getImageData(0, 0, clip.width, clip.height).data;
    }));
    const apart = (a, b, i) => Math.max(...[0, 1, 2].map(c => Math.abs(a[i + c] - b[i + c])));
    return letters.filter(({ left, right, top, bottom }) => {
      let pixels = 0;
      for (let y = Math.round(top) - clip.y; y < Math.round(bottom) - clip.y; y++) {
        for (let x = Math.round(left) - clip.x; x < Math.round(right) - clip.x; x++) {
          const i = (y * clip.width + x) * 4;
          if (apart(shown, blank, i) >= contrast && apart(again, blank, i) >= contrast && apart(shown, again, i) < contrast / 2) pixels++;
        }
      }
      return pixels < enough;
    }).map(letter => letter.character).join('');
  }, { pictures, clip, letters, contrast: LETTER_CONTRAST, enough: LETTER_PIXELS });
}

// A normal return shows a toast that fades by itself, never the notice the player has to dismiss.
// The text and the layout are read in one go, once the toast is fully faded in, so a slow machine cannot read it half gone.
// From that moment the toast is held: its own hiding and fading wait until its pictures are taken, then they happen.
export async function returnToast(page, text, timeout = 20000) {
  const seen = await page.waitForFunction(expected => {
    const toast = document.querySelector('#walk-toast');
    const style = getComputedStyle(toast);
    const shown = toast.textContent;
    if (toast.hidden || style.opacity !== '1' || (expected.exact ? shown !== expected.exact : !new RegExp(expected.source).test(shown))) return null;
    const box = toast.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(toast);
    const lines = [...range.getClientRects()];
    const points = lines.flatMap(r => [r.left + 1, (r.left + r.right) / 2, r.right - 1].map(x => [x, r.top + r.height / 2]));
    // The toast lets clicks through, so a plain hit test never finds it. Make it hittable for a moment, inside this one task
    // that no paint or click can interrupt: at both ends and the middle of every line the toast itself must be on top.
    // Then put it back: the same points must now reach exactly what lies under the toast.
    const inline = toast.style.pointerEvents;
    toast.style.pointerEvents = 'auto';
    const stacks = points.map(([x, y]) => document.elementsFromPoint(x, y));
    toast.style.pointerEvents = inline;
    const inToast = node => toast.contains(node);
    const clear = ['#map-status', '#side', '#pane-plan', '#tutorial-dock', '#inspector-toggle'].every(selector => {
      const node = document.querySelector(selector);
      if (!node.checkVisibility()) return true;
      const r = node.getBoundingClientRect();
      return r.left >= box.right || r.right <= box.left || r.top >= box.bottom || r.bottom <= box.top;
    });
    const letters = [];
    for (let i = 0; i < shown.length; i++) {
      if (!shown[i].trim()) continue;
      range.setStart(toast.firstChild, i);
      range.setEnd(toast.firstChild, i + 1);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      letters.push({ character: shown[i], left, right, top, bottom });
    }
    toast.style.setProperty('opacity', '1', 'important');
    let hide = false;
    Object.defineProperty(toast, 'hidden', { configurable: true, get: () => false, set: value => { hide = value; } });
    window.releaseReturnToast = () => {
      delete toast.hidden;
      toast.style.removeProperty('opacity');
      if (hide) toast.hidden = true;
    };
    return { shown, letters, box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom }, layout: {
      visible: style.visibility === 'visible' && lines.length > 0 && lines.every(r =>
        r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom),
      uncovered: stacks.every(stack => inToast(stack[0])),
      clicksPassThrough: points.every(([x, y], i) => {
        const hit = document.elementFromPoint(x, y);
        return hit !== null && !inToast(hit) && hit === stacks[i].find(node => !inToast(node));
      }),
      clear,
      fits: box.left >= 0 && box.top >= 0 && box.bottom <= innerHeight && box.right <= innerWidth &&
        toast.scrollWidth <= toast.clientWidth && toast.scrollHeight <= toast.clientHeight,
    } };
  }, typeof text === 'string' ? { exact: text } : { source: text.source }, { timeout }).then(handle => handle.jsonValue(), async () =>
    assert.fail('return toast "' + text + '"; last shown: ' + await page.locator('#walk-toast').textContent()));
  const { shown, layout } = seen;
  const unread = await unreadCharacters(page, seen).finally(() => page.evaluate(() => window.releaseReturnToast()));
  assert.deepEqual({ ...layout, unread },
    { visible: true, uncovered: true, clicksPassThrough: true, clear: true, fits: true, unread: '' }, 'return toast layout');
  assert.equal(await page.locator('#walk-banner').isVisible(), false, 'a normal return leaves no notice to dismiss');
  await page.waitForFunction(expected => document.querySelector('#walk-toast-live').textContent === expected, shown);
  return shown;
}
export const toastGone = page => page.locator('#walk-toast').waitFor({ state: 'hidden', timeout: 8000 });

export async function noSidewaysOverflow(page, width, label) {
  const seen = await page.evaluate(noOverflowExpr(width));
  assert.ok(seen.ok, label + ': no horizontal overflow ' + JSON.stringify(seen));
}
