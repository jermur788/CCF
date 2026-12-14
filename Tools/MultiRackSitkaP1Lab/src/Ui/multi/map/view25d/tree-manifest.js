// Stand-view tree manifest (presentation only; view25d tidy-up 2026-12-12).
// A small, data-driven registry of the living asset tree models. Everything it reports is read from the generated payload
// metadata (geometry.js, TREES block written by view25d/assets/pack-trees.py): each species' measured reference dimensions
// (heightM / dbhM / crownBaseM / crownRadiusM) per growth form, which art variant draws which form (interior / edge / open, or a
// single form), and the single drawn tier (LOD0). Display code asks this module instead of keeping its own per-species tables, so
// swapping in a new model (as the sessile oak Pass 3 swap did, view25d-oak-pass3-single-lod0-20261212) only means repacking the
// TREES block: no sizing edits in geometry.js or adapter.js. The engine's heightM / dbhCm / crownBaseM / radiusM still drive every drawn size (treeTransforms);
// nothing here is an ecological class and nothing flows back to the engine. No imports: plain data in, frozen data out.

// The one drawn tier of every stand tree (no LOD1 / LOD2 models, no level-of-detail switching).
export const TREE_LOD = 0;
// Growth forms a species may carry. A species with one form draws it for every art variant.
export const TREE_FORMS = Object.freeze(['interior', 'edge', 'open']);
// The four measured reference dimensions every living-tree model carries (metres).
export const REFERENCE_DIM_KEYS = Object.freeze(['heightM', 'dbhM', 'crownBaseM', 'crownRadiusM']);

// Model key of one species / art variant at the single drawn tier, e.g. 'sessile-oak:mature:0'.
export function treeModelKey(speciesId, variant) {
  return speciesId + ':' + variant + ':' + TREE_LOD;
}

// True for a decoded payload model that is a living stand tree at any tier other than the drawn one (never built or drawn).
export function isDroppedTier(model) {
  return Boolean(model) && model.kind === 'living-tree' && Number.isFinite(model.lod) && model.lod !== TREE_LOD;
}

// True when ref has all four reference dimensions as positive numbers and a crown base below the top.
export function isUsableReference(ref) {
  if (!ref) return false;
  for (const k of REFERENCE_DIM_KEYS) if (!(Number.isFinite(ref[k]) && ref[k] > 0)) return false;
  return ref.crownBaseM < ref.heightM;
}

// Display-layer aspect-stretch ceiling for open-grown sessile oak crowns (Owner Ruling Option (a), 2026-12-14).
// Prevents an open-grown oak model (naturally broad dome, ref (h - b) / r ~ 1.82) from stretching vertically into a narrow
// column when engine crownRadiusM is narrow relative to crown depth (H - B). Presentation only; zero flow back to the engine.
export const OPEN_OAK_MAX_CROWN_STRETCH = 1.25;

// Exact living-tree transform for a supplied model (reference dimensions h, d, r, b; authoritative engine H, D, R, B).
// Trunk and crown are scaled independently, never uniformly: trunk [D/d, H/h, D/d]; crown [sx, sy, sx] with
// sy = (H - B) / (h - b), lifted by B - b * sy in local tree space so the crown spans exactly B..H.
// By default sx = R / r (exact engine crown radius). When options.maxCrownStretch > 0 is supplied (open-grown oak),
// sx = max(R / r, sy / maxCrownStretch) so vertical-to-horizontal stretch sy / sx never exceeds maxCrownStretch,
// harmonising the crown against its manifest reference aspect ratio while keeping trunk H/D and crown B..H anchored to engine values.
export function treeTransforms(ref, H, D, R, B, options) {
  const sy = (H - B) / (ref.heightM - ref.crownBaseM);
  let sx = R / ref.crownRadiusM;
  const maxStretch = options && Number.isFinite(options.maxCrownStretch) && options.maxCrownStretch > 0
    ? options.maxCrownStretch : null;
  if (maxStretch !== null && sy > 0) {
    const minSx = sy / maxStretch;
    if (minSx > sx) sx = minSx;
  }
  return {
    trunkScale: [D / ref.dbhM, H / ref.heightM, D / ref.dbhM],
    crownScale: [sx, sy, sx],
    crownYOffset: B - ref.crownBaseM * sy,
  };
}

// The per-species block of a TREES meta for one species id. The packer names each block after the species id or one of its
// hyphen parts: 'sitka-spruce' -> 'sitka', 'sessile-oak' -> 'oak', 'beech' -> 'beech'. null when there is none.
function speciesBlockKey(meta, speciesId) {
  const candidates = [speciesId, ...String(speciesId).split('-')];
  for (const key of candidates) {
    const block = meta[key];
    if (block && typeof block === 'object' && block.forms && block.formOfVariant) return key;
  }
  return null;
}

// One species entry: its forms (variant, model key, reference, source GLB), the art variant -> form map and the block facts the
// diagnostics report (pass, revision, single model, retired forms, the edge form's open side).
function speciesEntry(meta, speciesId) {
  const blockKey = speciesBlockKey(meta, speciesId);
  const block = blockKey ? meta[blockKey] : {};
  const models = meta.models || {};
  const forms = {};
  for (const [form, f] of Object.entries(block.forms || {})) {
    const modelKey = treeModelKey(speciesId, f.variant);
    const model = models[modelKey] || null;
    forms[form] = Object.freeze({
      form,
      variant: f.variant,
      modelKey,
      // The reference the packer measured for this form; the decoded model of the same key carries the same numbers.
      reference: Object.freeze({ ...f.reference }),
      source: model ? model.source || null : null,
    });
  }
  const formNames = Object.keys(forms);
  return Object.freeze({
    speciesId,
    blockKey,
    lod: TREE_LOD,
    pass: block.pass === undefined ? null : block.pass,
    revision: block.revision === undefined ? null : block.revision,
    singleModel: block.singleModel === true,
    retiredForms: Object.freeze((block.retiredForms || []).slice()),
    edgeOpenSide: block.edgeOpenSide === undefined ? null : block.edgeOpenSide,
    formOfVariant: Object.freeze({ ...(block.formOfVariant || {}) }),
    forms: Object.freeze(forms),
    // Safe fallback for a variant the block does not list: the only form, else 'interior', else the first form.
    defaultForm: formNames.length === 1 ? formNames[0] : (forms.interior ? 'interior' : (formNames[0] || null)),
  });
}

// Builds the registry from a generated TREES meta (TREES_PAYLOAD_META). A missing or empty meta gives an empty registry, so every
// lookup returns null and callers keep their own fallback (the V2 living models).
export function createTreeManifest(meta) {
  const source = meta && typeof meta === 'object' ? meta : {};
  const species = Object.freeze(Array.isArray(source.species) ? source.species.slice() : []);
  const entries = {};
  for (const sp of species) entries[sp] = speciesEntry(source, sp);
  Object.freeze(entries);

  const entryFor = (speciesId) => (Object.prototype.hasOwnProperty.call(entries, speciesId) ? entries[speciesId] : null);
  // Growth form an art variant draws (or the species' default form for an unlisted variant); null for an unknown species.
  const formOfVariant = (speciesId, variant) => {
    const e = entryFor(speciesId);
    if (!e) return null;
    const form = e.formOfVariant[variant];
    return form && e.forms[form] ? form : e.defaultForm;
  };
  // The variant key that draws one growth form, or null when the species has no such form.
  const variantForForm = (speciesId, form) => {
    const e = entryFor(speciesId);
    return e && e.forms[form] ? e.forms[form].variant : null;
  };
  // Measured reference dimensions of the form an art variant draws, or null.
  const referenceFor = (speciesId, variant) => {
    const e = entryFor(speciesId);
    const form = formOfVariant(speciesId, variant);
    return e && form ? e.forms[form].reference : null;
  };
  // Diagnostics label of the packed art pass of a species ('pass3' for a block with pass 3), or null without one.
  const passLabel = (speciesId) => {
    const e = entryFor(speciesId);
    return e && Number.isFinite(e.pass) ? 'pass' + e.pass : null;
  };
  return Object.freeze({
    format: source.format || null,
    lod: TREE_LOD,
    // Tiers the packer shipped (always [TREE_LOD] for the single-tier block).
    treeLods: Object.freeze(Array.isArray(source.treeLods) ? source.treeLods.slice() : [TREE_LOD]),
    species,
    entries,
    hasSpecies: (speciesId) => Boolean(entryFor(speciesId)),
    entryFor,
    formOfVariant,
    variantForForm,
    referenceFor,
    passLabel,
    modelKeyFor: (speciesId, variant) => treeModelKey(speciesId, variant),
  });
}
