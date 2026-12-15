// Usage: CCF_ANGLE=gl node tests/wave3-stage1-tutorial/drive-wave3.mjs OUT 1920x1080 1280x720
// Reuse the ladder's real controls. First play the complete lesson from the opening
// screen, choosing Next and Extend. Then resume at the visit in a fresh session to
// verify Close independently, with manual Rack 2 carry at desktop size.
import { resolve } from 'node:path';
import { drive } from '../tutorial-stage1-ladder/drive-stage1-ladder.mjs';

const full = await drive(true);
const close = await drive(false, resolve(process.argv[2], 'close'));
for (const [size, journey] of full) {
  const alternate = close.get(size);
  console.log(`Wave 3 ${size}: ${journey.assertions + alternate.assertions} assertions (${journey.assertions} full + ${alternate.assertions} Close), ` +
    `${journey.passed + alternate.passed} groups passed, ${journey.failed + alternate.failed} failed`);
}
