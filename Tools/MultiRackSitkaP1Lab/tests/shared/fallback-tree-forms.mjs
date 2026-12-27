// Import this first to test the trees the stand draws when the living display forms cannot be read: Sitka Pass 7, oak and beech
// Pass 5. Planted oaks and beeches always use these models. The display forms themselves (Sitka a3a8c6046, oak and beech
// d6a0a4052) are checked in view25d-sitka-variations/test-forms-node.mjs and view25d-oak-beech-variations/test-broadleaf-forms.mjs.
import { failPack } from './woodland-packs.mjs';

export const FORM_PACKS = Object.freeze(['sitkaforms', 'oakforms', 'beechforms']);
for (const name of FORM_PACKS) failPack(name, name + ' withheld: this test checks the fallback trees');
