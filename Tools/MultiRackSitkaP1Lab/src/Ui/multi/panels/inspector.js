// S0c provenance: panels/inspector.js [L4] — section(s) 12 from multi.js
import { fetchBirchAlderTree, fetchScotsPineTree, readOnlyPost, currentFence } from '../api.js';
import { el, fill, fixed, label, pair, setIconLabel } from '../dom.js';
import { topicForSpecies } from '../encyclopedia/discovery.js';
import { currentScenarioTwo, isScenarioTwoWoodland, orderReasonText, scenarioTwoGroundCellAt, treeLabel, treeTitle, scopedExtensionSlots, BIRCH_ALDER_SLOT_IDS, DEADWOOD_NOT_RECORDED, SCOTS_PINE_SLOT_IDS, areaName, baseStatusText, birchAlderEcology, birchAlderTreeKey, byId, currentLens, deadwoodIsActive, deadwoodLifecycle, hooks, itemOf, isHabitatTree, isNativeBroadleafSpecies, pruneStatusOf, rootKey, referenceIn, s4Area, s4Tree, scotsPineEcology, scotsPineTreeKey, selectedId, speciesLabel, speciesOf, state, statusText, treeIn } from '../store.js';
import { fieldIcon, fieldTagData } from '../map/map-key.js';
import { renderTreePortrait } from './tree-portrait.js';
  // ---- Tree inspector, Prune box (species-aware) and Competition ------------------------------------------------------

  export function renderOverlap() {
    const box = byId('overlap');
    const overlap = state.overlap;
    if (!overlap || overlap.areaId !== state.areaId || state.mapMode !== 'tree') {
      box.hidden = true;
      byId('overlap-list').replaceChildren();
      return;
    }
    box.hidden = false;
    byId('overlap-heading').textContent = fill(label('CrownsOverlap'), { n: overlap.candidates.length });
    byId('overlap-list').replaceChildren(...overlap.candidates.map((candidate, index) => {
      const current = candidate.treeId === selectedId();
      return el('li', null, el('button', { type: 'button', class: 'small', 'data-pick': candidate.treeId,
        'data-focus-key': 'pick:' + candidate.treeId, 'aria-label': (current ? 'Selected ' : 'Select ') + treeLabel(candidate.treeId) },
        current ? 'Selected' : 'Select'), ' ', el('span', { class: 'mono' }, treeLabel(candidate.treeId)),
        ' (' + speciesLabel(speciesOf(candidate.treeId)) + ') — ' + statusText(candidate) + (index === 0 ? ' (topmost)' : ''));
    }));
  }

  function recordedReason(areaId, treeId) {
    const view = state.view;
    const pending = view.pending.find((order) => order.areaId === areaId && order.treeId === treeId);
    if (pending) return orderReasonText(pending.reason) + ' (pending order)';
    const approved = view.approved ? view.approved.orders.find((order) => order.areaId === areaId && order.treeId === treeId) : null;
    if (approved) return orderReasonText(approved.reason) + ' (approved order)';
    for (const event of view.events) {
      for (const change of event.areas) {
        const fell = change.fells.find((record) => record.treeId === treeId);
        if (fell) return orderReasonText(fell.reason) + ' (executed Fell, work revision ' + fell.workRevision + ')';
      }
    }
    return null;
  }

  function keyFact(term, value, unit) {
    return el('div', null, el('dt', null, term), el('dd', null, value, ' ', el('small', null, unit)));
  }

  // Standing deadwood & gradual decay: the selected dead tree's stem as Core records it (plain wording from the read-out).
  function deadwoodLifeFacts(dw, dl, spName) {
    const life = dw.life;
    const cause = dl.causeLabels[dw.cause] || dw.cause;
    const rows = [pair('Cause of death', cause + ' · year ' + dw.deathYear, 'wide')];
    if (!deadwoodIsActive(life)) {
      rows.push(pair('Deadwood', dl.decayedLabel + ' in year ' + life.decayedYear + ' · ' + dw.deadwoodId + ' · ' + spName, 'wide'));
      rows.push(pair('Returned to the forest floor', fixed(life.returnedToFloorVolumeM3, 3) + ' m³ of ' + fixed(dw.estimatedVolumeM3, 3) + ' m³', 'wide'));
      if (snagFellYear(life) !== null) rows.push(pair('Snag fell', 'year ' + snagFellYear(life)));
      return rows;
    }
    rows.push(pair('Deadwood', dl.postureLabels[life.posture] + ' · ' + dl.stageLabels[life.stage] + ' · ' + dw.deadwoodId + ' · ' + spName, 'wide'));
    rows.push(pair('Deadwood volume', fixed(life.remainingVolumeM3, 3) + ' m³ left of ' + fixed(dw.estimatedVolumeM3, 3) + ' m³', 'wide'));
    if (snagFellYear(life) !== null) rows.push(pair('Snag fell', 'year ' + snagFellYear(life)));
    return rows;
  }

  // The year a standing snag came down. Storm and felled stems were down from the year they died, which "Cause of death" shows.
  function snagFellYear(life) {
    return life.entryKind === 'NaturalDeath' && life.fallYear !== undefined && life.fallYear !== null ? life.fallYear : null;
  }

  // The Habitat lens deadwood card: Core counts and volumes when the woodland records standing deadwood, otherwise an honest
  // "not recorded" for every measure (never a zero).
  function standingDeadwoodSlotLines() {
    const dl = deadwoodLifecycle();
    if (!dl) {
      return [
        'Standing deadwood (snags): ' + DEADWOOD_NOT_RECORDED,
        'Fallen deadwood volume: ' + DEADWOOD_NOT_RECORDED,
        'Coarse deadwood pieces 20 cm across or more: ' + DEADWOOD_NOT_RECORDED,
        'Decay stages: ' + DEADWOOD_NOT_RECORDED,
        'Decayed into forest floor: ' + DEADWOOD_NOT_RECORDED,
        'This woodland was started without standing deadwood and gradual decay, so dead stems are not followed as they stand, fall and break down.',
      ];
    }
    const w = dl.woodland;
    const lane = dl.areas.find((a) => a.areaId === state.areaId);
    return [
      dl.postureLabels.Standing + ' (snags): ' + w.standingCount + ' · ' + fixed(w.standingVolumeM3, 3) + ' m³',
      // Said plainly when there are none: snags come only from trees the engine records dying naturally over the years.
      w.standingCount === 0 ? 'No standing snags yet. A snag appears only when a tree dies naturally as the years pass; none is ever invented.' : null,
      dl.postureLabels.Fallen + ': ' + w.fallenCount + ' · ' + fixed(w.fallenVolumeM3, 3) + ' m³',
      'Coarse deadwood pieces ' + fixed(dl.largeDiameterThresholdCm, 0) + ' cm across or more: ' + w.largeDiameterCount + ' · ' +
        fixed(w.largeDiameterVolumeM3, 3) + ' m³',
      'Decay stages: ' + dl.activeStages.map((stage, i) => dl.stageLabels[stage] + ' ' + w.stageCounts[i]).join(' · '),
      dl.decayedLabel + ': ' + w.decayedThisYearCount + ' this year (' + fixed(w.decayedThisYearVolumeM3, 3) + ' m³) · ' +
        w.decayedTotalCount + ' so far (' + fixed(w.decayedTotalVolumeM3, 3) + ' m³)',
      lane ? areaName(lane.areaId) + ': ' + lane.summary.standingCount + ' standing · ' + lane.summary.fallenCount + ' fallen' : null,
      'On the map a snag fades and greys as it decays; a fallen log lies where a snag has fallen.',
    ].filter((line) => line !== null);
  }

  // Plain player-facing death wording comes from Core's deadwood cause vocabulary (which carries "Died of old age"); the
  // page never re-derives a cause or shows a raw machine tag when Core supplies a label.
  function deathCauseText(cause) {
    const modelLabels = (state.stage4 && state.stage4.models && state.stage4.models.deathCauseLabels) ||
      (state.ecology && state.ecology.models && state.ecology.models.deathCauseLabels);
    if (modelLabels && modelLabels[cause]) return modelLabels[cause];
    const dl = deadwoodLifecycle();
    return dl && dl.causeLabels && dl.causeLabels[cause] ? dl.causeLabels[cause] : cause;
  }

  export function renderInspector() {
    const areaId = state.areaId;
    const id = selectedId();
    const tree = treeIn(areaId, id);
    const item = tree ? itemOf(areaId, id) : null;
    byId('inspector-empty').hidden = Boolean(tree && item);
    byId('inspector-body').hidden = !(tree && item);
    if (!tree || !item) { renderTreePortrait(areaId, null, null); return; }
    const sp = speciesOf(tree.treeId);
    const spName = speciesLabel(sp);
    const isReference = referenceIn(areaId) === id;
    const habitatRole = tree.isLiving && isHabitatTree(areaId, tree.treeId);
    // Species has its own link below the title.
    byId('insp-role').textContent = (item.isCrop ? 'Crop Tree' : habitatRole ? 'Habitat Tree' : isReference ? 'Reference tree' : 'Selected tree') +
      ' · ' + areaName(areaId);
    byId('insp-area').textContent = areaName(areaId);
    byId('insp-id').textContent = treeLabel(tree.treeId);
    byId('insp-id').title = treeTitle(tree.treeId);
    const habitat = tree.isLiving && isHabitatTree(areaId, tree.treeId);
    // Scenario 2: a dead stem the engine records as still standing is named a standing snag (the engine's deadwood posture).
    const snag = isScenarioTwoWoodland() && !tree.isLiving && s4Area(areaId)
      ? s4Area(areaId).canopy.fallenDeadwood.some((d) => d.treeId === tree.treeId && d.life && d.life.posture === 'Standing' &&
        deadwoodIsActive(d.life))
      : false;
    const chip = byId('insp-chip');
    chip.textContent = item.isCrop ? 'C · Retained' : habitat ? 'H · Habitat Tree'
      : snag ? 'Standing snag · ' + baseStatusText(item) : baseStatusText(item);
    chip.setAttribute('class', 'chip s-' + item.status + (item.isCrop ? ' crop' : '') + (habitat ? ' habitat' : '') + (snag ? ' snag' : ''));
    if (snag) chip.setAttribute('data-standing-snag', 'true');
    else chip.removeAttribute('data-standing-snag');
    chip.setAttribute('title', chip.textContent);
    chip.hidden = !item.isCrop && !habitat && item.status === 'Living';
    // Tree portrait beside the title (the six species in tree-illustrations.js; none for other species or a dead or felled tree).
    renderTreePortrait(areaId, tree, item);
    // Review R4 / Slice 4: the species is a link to its encyclopedia page (main.js opens it). A species with no page yet (Scots
    // pine, birch, alder) is plain text, so no link leads nowhere.
    const speciesTopic = topicForSpecies(sp);
    byId('insp-summary').replaceChildren(
      speciesTopic
        ? el('button', { type: 'button', class: 'link-button species-link', 'data-encyclopedia-species': sp,
          'aria-controls': 'encyclopedia', title: 'Open ' + spName + ' in the In-Game Encyclopedia' }, spName)
        : el('span', { class: 'species-name' }, spName),
      item.status === 'PendingFell' || item.status === 'ApprovedFell' ? '' : ' · ' + (snag ? 'Standing snag · ' : '') + baseStatusText(item));
    byId('insp-key').replaceChildren(
      keyFact('Diameter', fixed(tree.dbhCm, 1), 'cm'),
      keyFact('Height', fixed(tree.heightM, 1), 'm'),
      keyFact('Crown radius', fixed(tree.crownRadiusM, 1), 'm'));
    const compare = byId('tree-comparison');
    const year = state.view.source.ecologicalYear;
    compare.hidden = !tree.isLiving || year === 0;
    if (!compare.hidden) {
      const earlier = hooks.treeReading?.(areaId, id);
      const metric = (name, old, now, digits, unit) => el('span', null, name + ' ',
        el('b', null, fixed(old, digits)), ' → ', el('strong', null, fixed(now, digits) + ' ' + unit));
      compare.replaceChildren(el('strong', null, 'Then vs. Now'),
        ...(earlier ? [el('span', null, 'Year ' + earlier.year + ' → Year ' + year),
          metric('Diameter', earlier.dbhCm, tree.dbhCm, 2, 'cm'),
          metric('Crown radius', earlier.crownRadiusM, tree.crownRadiusM, 3, 'm')]
          : [el('span', null, 'No earlier reading for this tree')]));
    }
    renderFormLine(tree, item.isCrop, habitat);
    byId('inspect-close').setAttribute('aria-label', 'Close inspection of ' + treeLabel(tree.treeId) + ' (Escape)');
    byId('insp-pinned').textContent = isReference ? 'Your selection stays in view while you choose rivals.' : '';
    const facts = [
      pair('Species', spName + ' (' + sp + ')'),
      pair('DBH', fixed(tree.dbhCm, 2) + ' cm'),
      pair('Height', fixed(tree.heightM, 2) + ' m'),
      pair('Crown radius', fixed(tree.crownRadiusM, 3) + ' m'),
      pair('Age', tree.ageYears + ' years'),
      pair('Position', 'X ' + fixed(tree.xm, 2) + ' m east, Z ' + fixed(tree.zm, 2) + ' m north', 'wide'),
    ];
    if (tree.death) {
      facts.push(pair('Death year', tree.death.ecologicalYear));
      facts.push(pair('Cause', deathCauseText(tree.death.cause)));
    }
    const s4 = s4Tree(areaId, tree.treeId);
    const ps = pruneStatusOf(areaId, tree.treeId);
    const dw = s4Area(areaId) ? s4Area(areaId).canopy.fallenDeadwood.find((d) => d.treeId === tree.treeId) : null;
    if (s4) {
      facts.push(pair('Life state', s4.lifeState + (s4.deathCause ? ' · ' + deathCauseText(s4.deathCause) + ', year ' + s4.deathYear : '')));
    } else if (tree.death && state.stage4) {
      const lifeState = tree.death.lifeState || (item.status === 'Felled' ? 'FelledStump' : 'BiologicallyDead');
      facts.push(pair('Life state', lifeState === 'BiologicallyDead'
        ? 'BiologicallyDead · ' + deathCauseText(tree.death.cause) + ', year ' + tree.death.ecologicalYear
        : lifeState));
    }
    if (tree.isLiving && ps) {
      facts.push(pair('Pruning lifts', ps.lifts + ' / ' + ps.maxLifts + ' (' + ps.minIntervalYears + '-yr wait)' +
        (s4 && s4.pruningLifts > 0 ? ' · crown base ' + fixed(s4.crownBaseHeightM, 1) + ' m · last lift year ' + s4.lastPruningYear : ''), 'wide'));
    }
    const salvagePanel = byId('salvage-inspector');
    salvagePanel.hidden = true;
    salvagePanel.replaceChildren();
    const dl = deadwoodLifecycle();
    if (dw && dl && dw.life) {
      facts.push(...deadwoodLifeFacts(dw, dl, spName));
    } else if (dw) {
      const bearing = dw.cause === 'windthrow'
        ? state.stage4?.jayWindstorms?.fallenStemBearings[dw.deathYear] : null;
      facts.push(pair('Fallen deadwood', dw.deadwoodId + ' · ' + spName + ' · vol ' + fixed(dw.estimatedVolumeM3, 3) + ' m³ · ' +
        (Number.isFinite(bearing) ? 'storm blew towards ' + (Math.round(bearing) % 360) + '°' : 'schematic direction'), 'wide'));
    }
    // A stem that has decayed into the forest floor is no longer there to extract.
    if (dw && (!dl || !dw.life || deadwoodIsActive(dw.life))) {
      if (dw.cause === 'windthrow' && state.lens === 'harvesting') {
        const natural = state.stage4?.jayWindstorms;
        const chosen = natural?.pendingSalvage.find((order) => order.deadwoodId === dw.deadwoodId);
        const approved = natural?.approvedSalvage.find((order) => order.deadwoodId === dw.deadwoodId);
        const selection = { SellAndExtract: '1', KeepForUse: '2' }[(approved || chosen)?.choice] || '0';
        const select = el('select', { id: 'inspect-salvage-choice', 'data-salvage-id': dw.deadwoodId },
          el('option', { value: '0' }, 'Leave as fallen deadwood'),
          el('option', { value: '1' }, 'Sell and extract'),
          el('option', { value: '2' }, 'Keep for use'));
        select.value = selection;
        select.disabled = state.busy || Boolean(state.view.approved) || !state.economyEnabled;
        // The note is optional; a null child would become a literal "null" text node, so it is only passed when present.
        const note = !state.economyEnabled ? el('p', { class: 'small-note' }, 'Turn Money on in New Woodland to use the grouped harvest settlement.') :
          approved ? el('p', { class: 'small-note' }, 'Approved in Work Plan.') : null;
        salvagePanel.replaceChildren(el('label', { for: 'inspect-salvage-choice' }, 'Windthrow salvage'), select, ...(note ? [note] : []));
        salvagePanel.hidden = false;
      }
    }
    const reason = recordedReason(areaId, tree.treeId);
    if (reason !== null) facts.push(pair('Recorded reason', reason, 'wide'));
    facts.push(...scotsPineFacts(areaId, tree));
    facts.push(...birchAlderFacts(areaId, tree));
    if (typeof tree.elevationM === 'number' && Number.isFinite(tree.elevationM)) {
      facts.push(pair('Ground elevation', fixed(tree.elevationM, 1) + ' m'));
    } else if (state.view && state.view.terrain) {
      facts.push(pair('Ground elevation', 'Not available'));
    }
    const s2 = currentScenarioTwo();
    const treeGround = scenarioTwoGroundCellAt(s2 && s2.ground, tree.xm, tree.zm);
    if (treeGround) {
      if (treeGround.slopePercent !== null) facts.push(pair('Slope', treeGround.slopePercent + '%'));
      if (treeGround.exposurePercent !== null) {
        facts.push(pair('Exposure', (treeGround.exposurePercent > 0 ? '+' : '') + treeGround.exposurePercent + '%'));
      }
      if (treeGround.aspectDegrees !== undefined) {
        facts.push(pair('Downhill aspect', treeGround.aspectDegrees === null ? 'Level' : treeGround.aspectDegrees + '°'));
      }
    }
    byId('insp-facts').replaceChildren(...facts);
    const crop = byId('crop-button');
    crop.textContent = item.isCrop ? 'Unmark Crop' : 'Mark as Crop';
    crop.setAttribute('aria-label', label(item.isCrop ? 'MultiUnmarkCrop' : 'MultiMarkCrop'));
    crop.hidden = !tree.isLiving;
    byId('crop-note').textContent = item.isCrop ? label('MultiCropFellRefused') + '.' :
      item.status === 'PendingFell' ? 'This tree is in your Fell Plan. Choose Remove from Fell Plan, or ' + label('MultiMarkCrop') + ' to swap the Fell mark for a Crop mark.' :
      item.status === 'ApprovedFell' ? 'Choose Edit plan in Work Plan before marking this tree as a Crop Tree.' :
        tree.isLiving ? label('MultiCropSeparate') + '.' : 'Dead trees cannot retain a Crop designation.';
    renderHabitatControl(tree, item, habitat, ps);
    // "Fell this tree": any living tree that is not a retained Crop Tree (the engine refuses to fell a Crop Tree) can be
    // proposed on its own. onAddReference queues exactly one pending Fell order through the normal Work Plan gate.
    const addSelf = item.status === 'Living' && !item.isCrop;
    const fellSelf = byId('add-reference');
    byId('add-reference-wrap').hidden = !addSelf;
    setIconLabel(fellSelf, 'ccf-action-fell', 'Fell this tree');
    fellSelf.setAttribute('aria-label', 'Fell this tree: add ' + treeLabel(tree.treeId) + ' on its own to the Work Plan as one pending Fell order');
    byId('insp-remove-wrap').hidden = item.status !== 'PendingFell';
    // Playtest R3: the undo sits beside the tree actions and names the Fell Plan in the player's words.
    byId('insp-remove').textContent = 'Remove from Fell Plan';
    byId('insp-remove').setAttribute('aria-label', 'Remove ' + treeLabel(tree.treeId) + ' from the Fell Plan (undo its pending Fell)');
    byId('insp-approved-note').hidden = item.status !== 'ApprovedFell';
    byId('insp-threshold').textContent = label('MultiThresholdInformational');
    byId('insp-threshold').hidden = !tree.isLiving;
    renderPruneBox(areaId, tree, item, ps);
    renderGrowthHistory(areaId, tree);
  }

  // ---- Marteloscope reading, Habitat Tree control and growth history (UI & map controls) ----------------------------------
  // Stem form, crown position and defect come from the engine's marteloscope assessment on the view's tree record; the page
  // only maps each enum to its display words.
  const FORM_WORDS = Object.freeze({
    ClassA: ['Class A', 'Straight single bole, clean lower trunk: prime sawlog potential'],
    ClassB: ['Class B', 'Minor sweep or moderate branching: standard sawlog / palletwood'],
    ClassC: ['Class C', 'Major defect (fork, coarse limbs, rot or cavity): low timber value, often good habitat'],
  });
  const VIGOR_WORDS = Object.freeze({ Dominant: 'Dominant', CoDominant: 'Co-dominant', Subdominant: 'Subdominant', Suppressed: 'Suppressed' });

  function renderFormLine(tree, crop, habitat) {
    const line = byId('insp-form');
    const form = FORM_WORDS[tree.timberQualityClass];
    const vigor = VIGOR_WORDS[tree.crownVigor];
    line.hidden = !tree.isLiving || (!form && !vigor && !tree.defectNote);
    if (line.hidden) { line.replaceChildren(); return; }
    const parts = [];
    const { stem, shields } = fieldTagData(null, tree, null, crop, habitat);
    parts.push(el('span', { class: 'tree-badges' }, fieldIcon(stem), ...shields.map(role => fieldIcon(role.split(' ')[0], role))));
    if (form) parts.push(el('span', { 'data-insp-form': tree.timberQualityClass, title: form[1] }, 'Stem form ', el('strong', null, form[0])));
    if (vigor) parts.push(el('span', { 'data-insp-vigor': tree.crownVigor }, 'Crown ', el('strong', null, vigor)));
    if (tree.defectNote) parts.push(el('span', { 'data-insp-defect': 'true' }, tree.defectNote));
    line.replaceChildren(...parts.flatMap((part, i) => (i === 0 ? [part] : [' · ', part])));
  }

  // "Designate as Habitat Tree" / "Remove Habitat Designation". The engine keeps Habitat and Crop mutually exclusive and
  // refuses a tree that already has a Fell or Prune order; the note says so before the click, the engine decides.
  function renderHabitatControl(tree, item, habitat, ps) {
    const button = byId('habitat-button');
    const note = byId('habitat-note');
    button.hidden = !tree.isLiving;
    note.hidden = !tree.isLiving;
    if (!tree.isLiving) return;
    button.textContent = habitat ? 'Unmark Habitat' : 'Mark as Habitat';
    button.setAttribute('aria-pressed', String(habitat));
    button.setAttribute('aria-label', habitat ? 'Remove the Habitat Tree designation of ' + treeLabel(tree.treeId)
      : 'Designate ' + treeLabel(tree.treeId) + ' as a retained Habitat Tree');
    const planned = item.status === 'PendingFell' || item.status === 'ApprovedFell' || Boolean(ps && ps.planState);
    note.textContent = habitat
      ? 'Retained for wildlife: never felled or pruned for timber while designated.'
      : planned ? 'This tree has a Fell or Prune order; remove it from the Work Plan before designating it as a Habitat Tree.'
        : item.isCrop ? 'Designating it as a Habitat Tree removes its Crop Tree designation.'
          : 'A Habitat Tree is kept for deadwood, cavities and wildlife, and is left out of thinning and pruning.';
  }

  // The selected tree's recorded DBH checkpoints (start, each thinning, now) read from the engine for this exact root.
  async function requestTreeHistory(areaId, treeId, key) {
    const req = ++state.treeHistoryRequest;
    state.treeHistory = { pending: key };
    const outcome = await readOnlyPost('api/multi/tree/history', { fence: currentFence(), areaId, treeId });
    if (req !== state.treeHistoryRequest) return;
    state.treeHistory = outcome.kind === 'ok' ? { key, history: outcome.payload }
      : { key, refusal: outcome.refusal || { code: 'Transport', message: outcome.detail || 'no reply' } };
    if (hooks.renderTreeDetailsOnly) hooks.renderTreeDetailsOnly();
    else if (hooks.renderAll) hooks.renderAll();
  }

  function treeHistoryDetail(areaId, treeId) {
    const key = rootKey() + '|' + areaId + '|' + treeId;
    const cached = state.treeHistory;
    if (cached && cached.key === key) return cached;
    if (!cached || cached.pending !== key) requestTreeHistory(areaId, treeId, key);
    return { pending: key };
  }

  const CHECKPOINT_WORDS = Object.freeze({ SimulationStart: 'Start', PreThinning: 'Before cut', Current: 'Now' });

  function renderGrowthHistory(areaId, tree) {
    const box = byId('insp-growth');
    const list = byId('insp-growth-list');
    const note = byId('insp-growth-note');
    if (box.dataset.tree !== tree.treeId) {
      box.open = false;
      box.dataset.tree = tree.treeId;
    }
    const detail = treeHistoryDetail(areaId, tree.treeId);
    box.hidden = false;
    if (detail.pending || detail.refusal) {
      list.replaceChildren();
      note.textContent = detail.pending ? 'Loading growth history…' : 'Growth record unavailable right now.';
      box.removeAttribute('data-growth-rows');
      return;
    }
    const rows = detail.history.checkpoints || [];
    // Bar lengths are display scaling only (each recorded DBH against the largest recorded DBH in this list).
    const largest = rows.reduce((m, c) => Math.max(m, c.dbhCm), 0) || 1;
    list.replaceChildren(...rows.map((c) => {
      // The page CSP (style-src 'self') refuses style attributes; the bar width is set through the CSSOM instead.
      const fill = el('span', { class: 'growth-fill' });
      fill.style.width = fixed(100 * c.dbhCm / largest, 1) + '%';
      return el('li', { class: 'growth-row', 'data-growth-kind': c.kind },
        el('span', { class: 'growth-label' }, CHECKPOINT_WORDS[c.kind] + ' · year ' + c.ecologicalYear),
        el('span', { class: 'growth-bar', 'aria-hidden': 'true' }, fill),
        el('span', { class: 'growth-value' }, fixed(c.dbhCm, 1) + ' cm' + (c.isLiving ? '' : ' (dead)')));
    }));
    box.setAttribute('data-growth-rows', String(rows.length));
    note.textContent = rows.some((c) => c.kind === 'PreThinning')
      ? 'Diameters before each thinning.'
      : '';
  }

  function renderPruneBox(areaId, tree, item, ps) {
    const box = byId('prune-box');
    byId('tree-pruning').hidden = box.hidden = !tree.isLiving || !ps;
    if (box.hidden) return;
    byId('prune-lifts').textContent = speciesLabel(ps.speciesId) + ' · ' + ps.lifts + ' / ' + ps.maxLifts + ' lifts (' + ps.minIntervalYears + '-yr wait)';
    let status;
    if (ps.planState === 'PendingPrune') status = 'Pending Prune — no crown is cut until the approved plan is executed.';
    else if (ps.planState === 'ApprovedPrune') status = 'Approved Prune — the crown is cut only when the plan is executed.';
    else if (ps.eligible) status = 'Eligible now: next lift raises the crown base to ' + fixed(ps.nextTargetM, 1) + ' m.';
    else status = 'Not eligible: ' + ps.refusalReason + (ps.nextEligibleYear !== undefined && ps.nextEligibleYear !== null
      ? ' (next lift possible in year ' + ps.nextEligibleYear + ')' : '') + '.';
    byId('prune-status').textContent = status;
    const add = byId('prune-add');
    setIconLabel(add, 'ccf-action-prune', label('MultiAddToPrunePlan'));
    add.hidden = Boolean(ps.planState);
    const remove = byId('prune-remove');
    remove.hidden = ps.planState !== 'PendingPrune';
    setIconLabel(remove, 'ccf-action-prune', 'Remove Prune from Work Plan');
    remove.setAttribute('aria-label', 'Remove the pending Prune of ' + treeLabel(tree.treeId));
    byId('prune-why').textContent = pruneAvailability(areaId, item, ps).why || label('MultiPrunePendingNote') + '.';
  }

  export function pruneAvailability(areaId, item, ps) {
    if (!ps || !item) return { ok: false, why: 'Select a living tree.' };
    if (!ps.eligible) return { ok: false, why: 'Not eligible (engine): ' + ps.refusalReason + '.' };
    if (ps.planState) return { ok: false, why: 'Already in the Work Plan as a Prune.' };
    if (item.status === 'PendingFell' || item.status === 'ApprovedFell') return { ok: false, why: 'This tree has a Fell order; one order per tree.' };
    if (state.view.approved) return { ok: false, why: 'The plan is approved, so editing is locked. Cancel the approved plan to change it.' };
    return { ok: true, why: null };
  }

  export function renderPruneGate() {
    const areaId = state.areaId;
    const id = selectedId();
    const ps = id ? pruneStatusOf(areaId, id) : null;
    byId('prune-add').disabled = !pruneAvailability(areaId, id ? itemOf(areaId, id) : null, ps).ok;
  }

  // ---- Scots pine & site moisture (Part 2): inspector rows and live lens slots, every value read from Core ----------------

  async function requestScotsPineTree(areaId, treeId, key) {
    const req = ++state.scotsPineTreeRequest;
    state.scotsPineTree = { key: null, pending: key };
    const outcome = await fetchScotsPineTree(areaId, treeId);
    if (req !== state.scotsPineTreeRequest) return;
    state.scotsPineTree = outcome.kind === 'ok' ? { key, tree: outcome.tree }
      : { key, refusal: outcome.kind === 'refused' ? outcome.refusal : { code: 'Transport', message: outcome.detail } };
    if (hooks.renderTreeDetailsOnly) hooks.renderTreeDetailsOnly();
    else if (hooks.renderAll) hooks.renderAll();
  }

  // The selected tree's Core site/pine detail when it is current for this exact root, else null (and a read is started).
  function scotsPineTreeDetail(areaId, treeId) {
    if (!scotsPineEcology() || !treeId) return null;
    const key = scotsPineTreeKey(areaId, treeId);
    const cached = state.scotsPineTree;
    if (cached && cached.key === key) return cached;
    if (!cached || cached.pending !== key) requestScotsPineTree(areaId, treeId, key);
    return { pending: key };
  }

  function scotsPineFacts(areaId, tree) {
    const detail = scotsPineTreeDetail(areaId, tree.treeId);
    if (!detail) return [];
    if (detail.pending) return [pair('Site moisture', 'Reading the Core site detail…', 'wide')];
    if (detail.refusal) return [pair('Site moisture', 'Unavailable', 'wide')];
    const t = detail.tree;
    const rows = [
      pair('Site moisture', t.moistureLabel + (t.habitatCaution ? ' · habitat-protection caution' : ''), 'wide'),
      pair('Moisture modifiers', t.modifierIsNeutral
        ? 'NeutralLegacy — no moisture modifier (establishment 1.00 · growth 1.00)'
        : speciesLabel(t.speciesId) + ': establishment ' + fixed(t.establishmentModifier, 2) + ' · growth ' + fixed(t.growthModifier, 2) +
          ' (separate modifiers, [Calibration])', 'wide'),
    ];
    if (t.isScotsPine) {
      rows.push(pair('GROWFOR growth', t.lateLifeContinuation ? t.growthNote : t.withinGrowthDomain
        ? 'Inside the domain · DBH +' + fixed(t.siteAdjustedDbhIncrementCm, 3) + ' cm/yr (potential ' + fixed(t.potentialDbhIncrementCm, 3) + ' cm/yr)'
        : t.growthNote, 'wide'));
      rows.push(pair('Pine pruning', t.pruningLifts + ' / 2 lifts · pruned to ' + fixed(t.prunedHeightM, 1) + ' m' +
        (t.nextLiftTargetM !== null && t.nextLiftTargetM !== undefined ? ' · next lift to ' + fixed(t.nextLiftTargetM, 1) + ' m' : ' · 5–6 m target reached'), 'wide'));
      rows.push(pair('Timber grade now', t.timberSortment + ' · €' + fixed(t.timberPriceEurPerTonne, 0) + '/t · ' + fixed(t.timberVolumeM3, 3) + ' m³ → ' +
        fixed(t.timberGreenTonnes, 3) + ' green t · gross €' + fixed(t.timberValueEur, 2) + ' [Calibration]', 'wide'));
      rows.push(pair('Grade reason', t.timberReason + (t.tightEarlyStocking ? ' Tight early stocking recorded.' : ''), 'wide'));
    }
    return rows;
  }

  function zoneModifierText(site, speciesId) {
    return site.modifiers.filter((m) => m.speciesId === speciesId).map((m) => {
      const zone = site.zones.find((z) => z.moistureClass === m.moistureClass);
      return (zone ? zone.label : m.moistureClass) + ': establishment ' + fixed(m.establishment, 2) + ' · growth ' + fixed(m.growth, 2);
    }).join(' | ');
  }

  function selectedPineDetail() {
    const id = selectedId();
    const cached = state.scotsPineTree;
    return id && cached && cached.tree && cached.key === scotsPineTreeKey(state.areaId, id) && cached.tree.isScotsPine ? cached.tree : null;
  }

  // ---- Downy birch & Common alder (Part 2): the same per-tree Core cache and live slot rows ---------------------------------

  async function requestBirchAlderTree(areaId, treeId, key) {
    const req = ++state.birchAlderTreeRequest;
    state.birchAlderTree = { key: null, pending: key };
    const outcome = await fetchBirchAlderTree(areaId, treeId);
    if (req !== state.birchAlderTreeRequest) return;
    state.birchAlderTree = outcome.kind === 'ok' ? { key, tree: outcome.tree }
      : { key, refusal: outcome.kind === 'refused' ? outcome.refusal : { code: 'Transport', message: outcome.detail } };
    if (hooks.renderTreeDetailsOnly) hooks.renderTreeDetailsOnly();
    else if (hooks.renderAll) hooks.renderAll();
  }

  function birchAlderTreeDetail(areaId, treeId) {
    if (!birchAlderEcology() || !treeId || !isNativeBroadleafSpecies(speciesOf(treeId))) return null;
    const key = birchAlderTreeKey(areaId, treeId);
    const cached = state.birchAlderTree;
    if (cached && cached.key === key) return cached;
    if (!cached || cached.pending !== key) requestBirchAlderTree(areaId, treeId, key);
    return { pending: key };
  }

  function birchAlderFacts(areaId, tree) {
    const detail = birchAlderTreeDetail(areaId, tree.treeId);
    if (!detail) return [];
    if (detail.pending) return [pair('Native broadleaf', 'Reading the Core species detail…', 'wide')];
    if (detail.refusal) return [pair('Native broadleaf', 'Unavailable', 'wide')];
    const t = detail.tree;
    if (!t.isNativeBroadleaf) return [];
    const rows = [];
    rows.push(pair(t.displayName + ' growth', t.lateLifeContinuation ? t.growthNote : t.withinTeachingDomain
      ? 'Inside the teaching window · DBH +' + fixed(t.siteAdjustedDbhIncrementCm, 3) + ' cm/yr (potential ' + fixed(t.potentialDbhIncrementCm, 3) + ' cm/yr)'
      : t.growthNote, 'wide'));
    rows.push(pair(t.displayName + ' pruning', t.pruningLifts + ' lifts · pruned to ' + fixed(t.prunedHeightM, 1) + ' m' +
      (t.nextLiftTargetM !== null && t.nextLiftTargetM !== undefined ? ' · next lift to ' + fixed(t.nextLiftTargetM, 1) + ' m' : ' · no further lift'), 'wide'));
    rows.push(pair('Timber grade now', t.timberSortment + ' · €' + fixed(t.timberPriceEurPerTonne, 0) + '/t · ' + fixed(t.timberVolumeM3, 3) + ' m³ → ' +
      fixed(t.timberGreenTonnes, 3) + ' green t · gross €' + fixed(t.timberValueEur, 2), 'wide'));
    if (t.qualityStemUnpriced) rows.push(pair('Quality stem', t.buyerNote || 'Quality stem — no local specialist buyer', 'wide'));
    if (t.heartRotDowngrade) rows.push(pair('Heart-rot inspection', 'Age ' + tree.ageYears + ': downgraded to bulk firewood/pulp. A flag only — the tree is not killed.', 'wide'));
    rows.push(pair('Grade reason', t.timberReason, 'wide'));
    return rows;
  }

  function selectedBirchAlderDetail() {
    const id = selectedId();
    const cached = state.birchAlderTree;
    return id && cached && cached.tree && cached.key === birchAlderTreeKey(state.areaId, id) && cached.tree.isNativeBroadleaf ? cached.tree : null;
  }

  function birchAlderSlotLines(slotId) {
    const ba = birchAlderEcology();
    if (!ba) return null;
    const site = ba.site;
    const last = ba.accounts.length > 0 ? ba.accounts[ba.accounts.length - 1] : null;
    const selected = selectedBirchAlderDetail();
    // The count is every deadwood record of the species since Year 0. With standing deadwood recorded those include snags
    // still standing and stems already decayed into the forest floor, so they are records, not logs.
    const deadwoodNoun = deadwoodLifecycle() ? ' deadwood records' : ' deadwood logs';
    const speciesLine = (sp) => sp.displayName + ': ' + sp.livingAdults + ' adults, ' + sp.activePlanted + ' planted saplings, ' +
      sp.activeRecruits + ' natural recruits, ' + sp.deadwood + deadwoodNoun + ' · next year ' +
      (sp.nextYearIsGoodSeedYear ? 'good' : 'poor') + ' seed year';
    switch (slotId) {
      case 'birch-alder-profiles':
        return [
          ...ba.species.map(speciesLine),
          'Quality-stem inspection: ' + ba.species.map((s) => s.displayName + ' from ' + fixed(s.qualityStemMinimumDbhCm, 0) + ' cm DBH').join('; ') +
            ' · alder heart-rot inspection from age ' + ba.heartRotOnsetYears,
          ba.qualityStemNote,
          selected ? 'Selected ' + treeLabel(selected.treeId) + ' (' + selected.displayName + '): ' +
            (selected.lateLifeContinuation ? selected.growthNote
              : selected.withinTeachingDomain ? 'DBH +' + fixed(selected.siteAdjustedDbhIncrementCm, 3) + ' cm/yr' : 'outside the growth window this year') : null,
          ba.timberRule,
        ].filter((line) => line !== null);
      case 'birch-alder-planting':
        return [
          'Plantable nursery species: ' + ba.species.map((s) => s.displayName + ' (€' + fixed(s.saplingMaterialEurPerTree, 2) + '/tree)').join(', '),
          'Site at this woodland: ' + site.wholeStandLabel,
          ...ba.species.filter((s) => s.isGoodSeedYearNow).map((s) => s.displayName + ' has a good seed year now (local seed only)'),
          last ? 'Year ' + last.yearBefore + '→' + last.yearAfter + ': ' + last.birchRecruited + ' birch and ' + last.alderRecruited +
            ' alder recruited; ' + last.promoted + ' promoted; ' + last.juvenileDeaths + ' juvenile deaths' : 'Awaiting the first native broadleaf year.',
        ];
      default:
        return null;
    }
  }

  function liveSlotLines(slotId, sp) {
    const site = sp.site;
    const last = sp.accounts.length > 0 ? sp.accounts[sp.accounts.length - 1] : null;
    const pine = selectedPineDetail();
    const lines = [];
    switch (slotId) {
      case 'scots-pine-profile':
        lines.push('Living Scots pine adults: ' + sp.livingPineAdults + ' · planted pine saplings active: ' + sp.activePlantedPine);
        if (last) lines.push('Year ' + last.yearBefore + '→' + last.yearAfter + ': ' + last.adultsGrowing + ' grew inside the GROWFOR domain, ' +
          last.adultsOutsideDomain + ' outside it (no DBH growth modelled)');
        lines.push('Pruning: 2 lifts — 2.5 m then 5.5 m (5–6 m clear-bole target), 5 years apart');
        if (pine) lines.push('Selected ' + treeLabel(pine.treeId) + ': ' + (pine.lateLifeContinuation ? pine.growthNote :
          pine.withinGrowthDomain ? 'DBH +' + fixed(pine.siteAdjustedDbhIncrementCm, 3) + ' cm/yr' : 'outside the growth domain'));
        break;
      case 'soil-moisture-overlay': {
        const natives = birchAlderEcology();
        lines.push('Site: ' + site.wholeStandLabel);
        if (!site.isNeutral) {
          lines.push('Scots pine — ' + zoneModifierText(site, 'scots-pine'));
          lines.push('Sitka spruce — ' + zoneModifierText(site, 'sitka-spruce'));
          for (const species of natives?.species ?? []) {
            lines.push(species.displayName + ' — ' + zoneModifierText(site, species.speciesId));
          }
        } else {
          lines.push('NeutralLegacy: every species keeps ' + zoneModifierText(site, 'sitka-spruce') + ' (no moisture effect)');
        }
        lines.push('Next year: ' + (sp.nextYearIsGoodSeedYear ? 'good' : 'poor') + ' Scots pine seed year (local seed only)');
        if (natives && (natives.accounts.length > 0 || natives.species.some((species) => species.livingAdults || species.activePlanted))) {
          for (const species of natives.species) {
            lines.push('Next year: ' + (species.nextYearIsGoodSeedYear ? 'good' : 'poor') + ' ' + species.displayName +
              ' seed year (local seed only) · active natural recruits: ' + species.activeRecruits);
          }
        }
        lines.push('Natural pine recruits active: ' + sp.recruits.length + (last ? ' · year ' + last.yearAfter + ': ' + last.recruited +
          ' recruited in ' + last.eligibleCells + ' eligible gap cells, ' + last.promoted + ' promoted' : ''));
        lines.push(sp.plant.note);
        break;
      }
      case 'scots-pine-timber-grader':
        lines.push('Sawlog €' + fixed(sp.timber.sawlogEurPerTonne, 0) + '/t · Small roundwood €' + fixed(sp.timber.smallRoundwoodEurPerTonne, 0) +
          '/t · Pulp/chip €' + fixed(sp.timber.pulpChipEurPerTonne, 0) + '/t at ' + fixed(sp.timber.greenDensityTPerM3, 2) + ' green t/m³');
        lines.push(sp.timber.rule);
        if (pine) lines.push('Selected ' + treeLabel(pine.treeId) + ': ' + pine.timberSortment + ' · gross €' + fixed(pine.timberValueEur, 2));
        break;
      case 'sensitive-wet-ground':
        lines.push(site.habitatCaution ? site.habitatCautionText : 'No stagnant poor bog on this site — no habitat-protection caution.');
        // Every Scots pine deadwood record since Year 0 (unchanged count). With standing deadwood recorded they include standing
        // snags and stems already decayed into the forest floor, so the line says records; without it every record is a log.
        lines.push((deadwoodLifecycle() ? 'Scots pine deadwood records: ' : 'Scots pine deadwood logs: ') + sp.pineDeadwood);
        break;
      default:
        return null;
    }
    return lines;
  }

  function naturalSlotLines(slot) {
    const natural = state.stage4?.jayWindstorms;
    if (!natural) return null;
    if (slot === 'jay-acorn-dispersal' && natural.options.jayAcornDispersal) {
      const mast = natural.latestOakMast;
      return [
        'Jays divert some local acorns in an oak mast year. Delivered acorns pass through ordinary regeneration and browsing.',
        natural.options.nearbyOakWoodland ? 'Nearby Oak Woodland · ' + natural.options.nearbyOakWoodlandEdge + ' edge.' : 'Nearby Oak Woodland off.',
        mast ? 'Year ' + mast.year + ' oak mast · ' + mast.onMapDelivered + ' local delivered, ' +
          (mast.onMapDiverted - mast.onMapDelivered) + ' local exported · ' + mast.nearbyDelivered +
          ' nearby delivered, ' + mast.nearbyExported + ' nearby exported.' : 'Awaiting a good oak mast year.',
      ];
    }
    if (slot === 'windstorm-salvage' && natural.exposure) {
      return [
        'Windthrown stems stay as fallen deadwood by default. Select a fallen tree to queue extraction through a Work Plan.',
        natural.teachingNote,
      ];
    }
    if (slot === 'windstorm-deadwood-resilience' && natural.exposure) {
      const bands = natural.exposure;
      return [
        'Living stems · Stable ' + bands.stable + ' · Watch ' + bands.watch + ' · Exposed ' + bands.exposed,
        natural.fallenWindthrowStems + ' windthrown stems left as fallen deadwood · ' + natural.extractedStems + ' extracted.',
        'Fallen log icons point in the direction the storm blew towards.',
      ];
    }
    return null;
  }

  export function renderLensSlots() {
    const host = byId('lens-slots-list');
    const summary = byId('lens-slots-summary');
    if (!host || !summary) return;
    const lens = currentLens();
    // Demo 1 scope: the extension readings belong to later-scenario systems, so the scope returns none.
    const slots = scopedExtensionSlots(lens);
    const sp = scotsPineEcology();
    if (slots.length === 0 && !sp) {
      // Nothing extra to read for this lens: the "More readings" block stays out of the way instead of pointing elsewhere.
      byId('lens-slots-details').hidden = true;
      summary.textContent = 'More readings for this lens (0)';
      host.replaceChildren();
      return;
    }
    // The Habitat deadwood card always reads Core (its counts, or "not recorded"), so it shows without a selected tree.
    const hasLiveNaturalSlot = slots.some((slot) => slot.id === 'standing-deadwood' || naturalSlotLines(slot.id));
    byId('lens-slots-details').hidden = byId('inspector-body').hidden && !hasLiveNaturalSlot;
    summary.textContent = 'More readings for this lens (' + slots.length + ')';
    if (slots.length === 0) {
      const rows = [];
      if (sp) {
        rows.push(el('li', { 'data-site-moisture': sp.site.mode, 'data-extension-lens': lens.id },
          el('div', { class: 'slot-row-head' }, el('strong', null, 'Site moisture'), el('span', { class: 'tag' }, 'Available')),
          el('p', { class: 'small-note', 'data-site-label': 'true' }, sp.site.wholeStandLabel),
          sp.site.habitatCaution ? el('p', { class: 'warning slot-caution', role: 'note' }, sp.site.habitatCautionText) : null));
      }
      rows.push(el('li', { class: 'small-note' },
        'Other lenses show readings for regeneration and, from Scenario 2, harvesting and habitat.'));
      host.replaceChildren(...rows);
      return;
    }
    host.replaceChildren(...slots.map((slot) => {
      const deadwood = slot.id === 'standing-deadwood';
      const nativeLines = BIRCH_ALDER_SLOT_IDS.includes(slot.id) ? birchAlderSlotLines(slot.id) : null;
      const lines = deadwood ? standingDeadwoodSlotLines()
        : nativeLines ?? (sp && SCOTS_PINE_SLOT_IDS.includes(slot.id) ? liveSlotLines(slot.id, sp) : naturalSlotLines(slot.id));
      const recorded = deadwood ? (deadwoodLifecycle() ? 'recorded' : 'not-recorded') : null;
      return el('li', { 'data-extension-slot': slot.id, 'data-extension-lens': lens.id, 'data-slot-live': lines ? 'true' : 'false',
        'data-deadwood-state': recorded },
        el('div', { class: 'slot-row-head' },
          el('strong', null, slot.feature),
          el('span', { class: 'tag' }, recorded === 'not-recorded' ? 'Not recorded' : lines ? 'Available' : 'Coming later')),
        el('p', { class: 'small-note' }, slot.label),
        lines ? el('ul', { class: 'slot-live' }, ...lines.map((line, i) => el('li',
          i === 0 && slot.id === 'sensitive-wet-ground' && sp.site.habitatCaution ? { class: 'warning slot-caution', role: 'note' } : null, line))) : null);
    }));
  }

