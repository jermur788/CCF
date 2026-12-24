// The live way into Scenario 1 for the Playwright drivers, checked at each stop:
//   introduction pages 0–2 → Starting Menu → Start Scenario 1 → Scenario 1 briefing → (optional 3D walk) →
//   Welcome to the Woodland Map → Step 1 "Check my marks" → Continue.
// One place to change when the opening changes again.
//
// CCF_OPENING_MUTANT=<name> serves the page with that stop removed. The run must then FAIL at the matching check:
//   no-briefing  Start goes straight into Scenario 1
//   no-welcome   the Woodland Map welcome is never due
//   no-check     the first press on Step 1 moves straight on, without checking the marks
import assert from 'node:assert/strict';
import { noOverflowExpr } from './chromium-boot.mjs';

const MUTANTS = {
  'no-briefing': ['/multi/main.js', 'openBriefing({ restart: false, discardConfirmed: Boolean(discard) });',
    'startGuidedScenario({ restart: false, discardConfirmed: Boolean(discard) });'],
  'no-welcome': ['/multi/tutorial/runner.js', 'progress.mapWelcomePending = true;\n    forgetWelcomeWording();', 'forgetWelcomeWording();'],
  'no-check': ['/multi/tutorial/lessons/01-reading-releasing.js', 'checkMarks: true,', ''],
};
const MUTANT = process.env.CCF_OPENING_MUTANT || '';
assert.ok(!MUTANT || Object.hasOwn(MUTANTS, MUTANT), 'unknown opening mutant ' + MUTANT);

// Call before the first page.goto, with a Playwright page or browser context. Does nothing without CCF_OPENING_MUTANT.
export async function applyOpeningMutant(target) {
  if (!MUTANT) return;
  const [file, from, to] = MUTANTS[MUTANT];
  await target.route(url => url.pathname.endsWith(file), async route => {
    const response = await route.fetch();
    const source = (await response.text()).replaceAll('\r\n', '\n');
    if (source.split(from).length !== 2) {
      console.error('opening mutant ' + MUTANT + ' no longer matches ' + file);
      process.exit(2); // never let a mutant that changed nothing look like a caught one
    }
    await route.fulfill({ response, body: source.replace(from, () => to) });
    console.log('opening mutant', MUTANT, 'served in', file);
  });
}

const introPage = (page, n) => page.locator('[data-intro-page="' + n + '"]');
const appears = (locator, label, timeout = 45000) => locator.waitFor({ timeout }).catch(() => assert.fail(label));

// Pages 0–2, then the Starting Menu. The Scenario 1 briefing (page 3) must not be part of the introduction.
export async function throughIntroduction(page, { onPage, finish } = {}) {
  for (let n = 0; n <= 2; n++) {
    await appears(introPage(page, n), 'introduction page ' + n);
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

// The one-time "Welcome to the Woodland Map" card comes before Step 1.
export async function passMapWelcome(page, { onWelcome } = {}) {
  const start = page.locator('#tutorial-map-welcome-start');
  const firstStep = page.locator('#learn-step [data-tutorial-step-id]');
  await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
  await start.or(firstStep).first().waitFor({ timeout: 60000 });
  assert.ok(await start.isVisible(), 'the Woodland Map welcome comes before Step 1');
  assert.equal(await firstStep.count(), 0, 'Step 1 waits behind the welcome');
  assert.equal(await page.locator('#tutorial-step-prompt').innerText(), 'Welcome to the Woodland Map');
  if (onWelcome) await onWelcome();
  await start.click();
  await appears(page.locator('#learn-step [data-tutorial-step-id="stand-metrics"]'), 'the welcome leads to Step 1');
}

// Step 1: the first press checks the marks and says what it looked at, the second press moves on. Returns the check's text.
export async function checkMarksAndContinue(page, expected, { onChecked } = {}) {
  const button = page.locator('#tutorial-continue');
  const result = page.locator('[data-tutorial-mark-check]');
  assert.equal(await button.innerText(), 'Check my marks');
  assert.notEqual(await button.getAttribute('data-tutorial-check-marks'), null, 'the first press on Step 1 checks the marks');
  assert.equal(await result.count(), 0, 'nothing is checked yet');
  await button.click();
  await result.waitFor();
  const text = await result.innerText();
  if (expected) assert.match(text, expected, 'the check names the marks it looked at');
  assert.equal(await page.locator('#learn-step [data-tutorial-step-id="stand-metrics"]').count(), 1, 'checking stays on Step 1');
  assert.equal(await button.innerText(), 'Continue');
  if (onChecked) await onChecked();
  await button.click();
  return text;
}

// A normal return shows a toast that fades by itself, never the notice the player has to dismiss.
export async function returnToast(page, text, timeout = 20000) {
  const toast = page.locator('#walk-toast');
  await toast.filter({ hasText: text }).waitFor({ timeout }).catch(async () =>
    assert.fail('return toast "' + text + '"; last shown: ' + await toast.textContent()));
  const shown = await toast.textContent();
  if (typeof text === 'string') assert.equal(shown, text);
  assert.equal(await page.locator('#walk-banner').isVisible(), false, 'a normal return leaves no notice to dismiss');
  await page.waitForFunction(expected => document.querySelector('#walk-toast-live').textContent === expected, shown);
  return shown;
}
export const toastGone = page => page.locator('#walk-toast').waitFor({ state: 'hidden', timeout: 8000 });

export async function noSidewaysOverflow(page, width, label) {
  const seen = await page.evaluate(noOverflowExpr(width));
  assert.ok(seen.ok, label + ': no horizontal overflow ' + JSON.stringify(seen));
}
