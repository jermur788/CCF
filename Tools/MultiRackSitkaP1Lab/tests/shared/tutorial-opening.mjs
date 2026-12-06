// Shared by the /multi browser drivers that test features other than the tutorial.
//
// Since Tutorial Part 1 (SPEC-multi-2d-tutorial-part1-v1 TUT-P1-R08), a fresh browser profile opens /multi with the modal
// `#tutorial-opening` dialog. The dialog takes every click until the player picks an option. Each driver starts Edge with
// an empty --user-data-dir, so without help its first real click lands on the dialog instead of the page.
//
// These helpers start each page as a returning player who already chose "Start without guidance": they store the
// tutorial's own browser-local progress with `opening: 'none'` before the page loads. They do not change the product.
//
// Do NOT use this module in tests/tutorial-part1-ui. That suite must keep seeing the dialog on a fresh profile, so a
// real regression in the opening dialog still fails there.
//
// UI Redesign Slice 2: the `#tutorial-opening` dialog is retired. After the painted introduction (tests/shared/
// intro-opening.mjs) the full-window Starting Menu covers the page instead; tests/shared/start-menu.mjs closes it with
// "Back to the woodland". The seed below still records a returning player, and assertTutorialOpeningClosed still passes
// when the dialog is absent (it only fails if the stored choice did not take effect or a legacy dialog is open).

export const TUTORIAL_STORAGE_KEY = 'ccf.multi.tutorial.v1';

// The exact shape persistence.js accepts (freshState() with opening 'none'). Anything it rejects would be treated as
// corrupt and replaced with a fresh state, which would bring the dialog back. assertTutorialOpeningClosed catches that.
export const OPENING_NONE_PROGRESS = Object.freeze({
  schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {}, simplifyOverride: false,
});

// Call once per CDP session, before the first Page.navigate. The script runs before any page script on every later
// navigation and reload in that tab. It only writes when the key is absent, so progress the page saves itself is kept.
// localStorage throws on about:blank and other opaque origins; that is expected and ignored.
export async function seedTutorialOpeningNone(cdp) {
  const key = JSON.stringify(TUTORIAL_STORAGE_KEY);
  const value = JSON.stringify(JSON.stringify(OPENING_NONE_PROGRESS));
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => { try { if (window.localStorage.getItem(${key}) === null) window.localStorage.setItem(${key}, ${value}); } catch { /* opaque origin */ } })();`,
  });
}

// Call after the first /multi render. Throws (the driver reports it as FATAL) when the seed did not take effect or
// when the opening dialog is open anyway, so the driver stops with a clear reason instead of timing out on a blocked click.
export async function assertTutorialOpeningClosed(cdp, where) {
  const response = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const dialog = document.getElementById('tutorial-opening');
      let stored = null;
      try { stored = window.localStorage.getItem(${JSON.stringify(TUTORIAL_STORAGE_KEY)}); } catch { stored = 'UNAVAILABLE'; }
      return JSON.stringify({ dialogPresent: Boolean(dialog), dialogOpen: Boolean(dialog && dialog.open), stored });
    })()`,
    returnByValue: true,
  });
  const state = JSON.parse(response.result.value);
  let opening;
  try { opening = JSON.parse(state.stored).opening; } catch { opening = undefined; }
  if (state.dialogOpen || opening !== 'none') {
    throw new Error(`tutorial opening dialog not suppressed at ${where} (${JSON.stringify(state)})`);
  }
}
