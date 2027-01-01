// Controls-only fast path (SPEC-multi-2d-tutorial-part1-v1 §5.5.4, Appendix A.2). Data only: this module imports nothing.
// Step prompts and instructions are the owner-approved copy (ruling B-3). It runs on the current woodland and never replaces it
// (A-04), and it teaches no forestry. Checks bind only to engine facts.
export const LESSON = Object.freeze({
  lessonId: 'controls',
  schemaVersion: 1,
  availability: 'available',
  title: 'Just show me the controls',
  chapterLabel: 'Controls',
  blurb: 'Six short steps through the main controls, on the woodland you already have open.',
  intro: '',
  steps: Object.freeze([
    Object.freeze({
      id: 'select-rack',
      kind: 'read',
      prompt: 'Pick a rack and zoom in.',
      how: 'Click a rack in the mini-map above the zoom pill at the foot of the map (or press Q and E to step between racks), then zoom with its + and − buttons. W A S D or the arrow keys pan, X turns crown see-through on and off in the Stand Map (display only), and ? lists every key.\n\nWhile the map is active, Tab and Shift+Tab step through trees and never leave the map. F6 moves keyboard focus to the tutorial card, then the right-hand panel, then back to the map (Shift+F6 goes the other way); inside the card or the panel, Tab moves between its buttons as usual.',
    }),
    Object.freeze({
      id: 'lenses-tools',
      kind: 'read',
      prompt: 'Lenses change what you see; tools change what you do.',
      how: 'Use the lens bar at the foot of the map (or hold Shift and press the lens number: Shift + 1 Woodland, Shift + 2 Regeneration) to switch lens. Woodland is the main view: click any tree there to read it, mark it and tick its rivals.\n\nG cycles the candidate rings: Crop candidates, then Habitat candidates, then off. Inspect Cell sits beside the lens bar. Regeneration adds Plant and Spot Clear above it. Click the active tool again or press Esc to return to Select Tree.',
    }),
    Object.freeze({
      id: 'crop-and-competitors',
      kind: 'action',
      prompt: 'Mark a Crop Tree, then tick its competitors.',
      how: 'Click a tree on the map, then choose Crop Tree in the Tree tab, press C, or right-click anywhere on the map: a right-click toggles Crop Tree on the currently selected tree, wherever the pointer is, so it pairs with Tab / Shift+Tab. While Show Habitat Candidates is on (or in the Habitat lens) the same right-click toggles Habitat Tree instead.\n\nTick one to three numbered competitors (or press 1 to 5) and click Add to Fell plan at the foot of the tab (or press Spacebar). H toggles a Habitat Tree and Z undoes your last mark.',
      check: Object.freeze({ all: Object.freeze([Object.freeze({ id: 'cropTreeCountIncreased' }), Object.freeze({ id: 'pendingFellPresent' })]) }),
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'review-approve',
      kind: 'action',
      prompt: 'Review the plan, then approve.',
      how: 'Open the Work Plan tab (or press Shift+R), read the listed trees and their effect on the stand, then click Approve. Approve has no keyboard shortcut.',
      check: Object.freeze({ id: 'planApproved' }),
      spotlight: 'workplan',
    }),
    Object.freeze({
      id: 'execute',
      kind: 'action',
      prompt: 'Execute the approved plan.',
      how: 'With the plan approved, click Execute. Approve was your confirmation, so Execute carries out the plan straight away; there is no second dialog. Execute has no keyboard shortcut.',
      check: Object.freeze({ id: 'fellExecutedSinceBaseline' }),
      spotlight: 'workplan',
    }),
    Object.freeze({
      id: 'advance-history',
      kind: 'action',
      prompt: 'Advance time, then check History.',
      how: 'Use Advance Year at the top right (its arrow menu also offers Skip to Review, which asks you to confirm, and, when they are shown, Skip 2 cycles and Skip 3 cycles, which also ask first), then click History to see what changed.\n\nTime moves only from the Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles buttons; none of them has a keyboard shortcut. If one of those buttons has keyboard focus, Enter or Space presses it once (holding the key never repeats it), and focus then returns to the map.',
      check: Object.freeze({ id: 'yearAdvancedSinceBaseline' }),
    }),
  ]),
});
