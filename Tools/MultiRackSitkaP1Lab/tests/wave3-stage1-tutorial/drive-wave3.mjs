// Usage: CCF_ANGLE=gl node tests/wave3-stage1-tutorial/drive-wave3.mjs OUT 1920x1080 1280x720
// Reuse the ladder's real controls. First play the complete lesson from the opening screen, carrying Rack 2 across with the
// Extend tab. Then resume at Finish Rack 1 in a fresh session (the focused ladder), with a manual Rack 2 carry at desktop
// size. Wave 4 review cleanup: Stage 1 has 12 steps and no Stand Inspection visit, so the second journey no longer checks
// the visit's Close button; it checks the resumed drafting ladder instead.
import { resolve } from 'node:path';
import { drive } from '../tutorial-stage1-ladder/drive-stage1-ladder.mjs';

const full = await drive(true);
const focused = await drive(false, resolve(process.argv[2], 'focused'));
for (const [size, journey] of full) {
  const alternate = focused.get(size);
  console.log(`Wave 3 ${size}: ${journey.assertions + alternate.assertions} assertions (${journey.assertions} full + ${alternate.assertions} focused), ` +
    `${journey.passed + alternate.passed} groups passed, ${journey.failed + alternate.failed} failed`);
}
