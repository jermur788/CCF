// The side panel: why a tree is or is not a candidate, what changed, A against B, the Extend recipe and the owner's notes. All
// text comes from the server's engine explanations; nothing is computed here.

import { el, clear, table } from './dom.js';

const ICON = { Pass: '✓', Fail: '✗', Info: 'i', NotApplicable: '–' };
const CLASS = { Pass: 'pass', Fail: 'fail', Info: 'info', NotApplicable: 'na' };

function fixed(n, digits = 1) {
  return Number.isFinite(n) ? n.toFixed(digits) : String(n);
}

// One line per check; the engine's own sentence opens under it.
function gateList(gates) {
  return el('div', { className: 'gates' }, gates.filter((g) => g.key !== 'verdict' && g.outcome !== 'NotApplicable').map((g) =>
    el('details', { className: 'gate ' + (CLASS[g.outcome] || 'info'), 'data-gate': g.key },
      el('summary', null, el('span', { className: 'gate-icon', 'aria-label': g.outcome, text: ICON[g.outcome] || '?' }), el('span', { text: g.title })),
      el('p', { text: g.detail }))));
}

function answer(id, question, yes, reason, gates) {
  return [el('div', { className: 'answer', id },
    el('strong', null, question + ' ', el('span', { className: 'chip ' + (yes ? 'yes' : 'out'), text: yes ? 'Yes' : 'No' })),
    el('p', { text: reason })),
  el('details', { className: 'checks' }, el('summary', { text: 'Show every check' }), gateList(gates))];
}

// Once marked, the question is no longer "would it be suggested?" but whether it stands up on its own size and shape.
function markedCrop(e) {
  const short = e.cropGates.filter((g) => ['form', 'vigour', 'dbh'].includes(g.key) && g.outcome === 'Fail');
  return [el('div', { className: 'answer' + (short.length > 0 ? ' warn' : ''), id: 'crop-verdict' },
    el('strong', { text: 'Marked as a Crop Tree' }),
    el('p', { text: short.length === 0 ? 'It passes the base rule: stem form, crown and size.' : 'It does not pass the base rule on its own:' }),
    short.map((g) => el('p', { text: g.detail }))),
  el('details', { className: 'checks' }, el('summary', { text: 'Show every check' }), gateList(e.cropGates))];
}

// The five competitors the map numbers, and whether any has a thicker trunk than this tree.
function biggerCompetitors(e) {
  const bigger = e.topCompetitors.filter((c) => c.isBigger);
  if (e.topCompetitors.length === 0) return null;
  return el('div', { className: 'answer' + (bigger.length > 0 ? ' warn' : ''), id: 'bigger-competitors' },
    el('strong', { text: bigger.length === 0 ? 'None of its main competitors is bigger'
      : bigger.length + ' of its ' + e.topCompetitors.length + ' main competitors ' + (bigger.length === 1 ? 'is' : 'are') + ' bigger' }),
    bigger.length > 0 ? el('div', { className: 'chips' }, bigger.map((c) => el('span', { className: 'chip', text: c.rank + ' · ' + c.label + ' · ' + fixed(c.dbhCm) + ' cm' }))) : null);
}

export function renderTreeEmpty(panel) {
  clear(panel).append(el('h2', { text: 'Click a tree on the map' }),
    el('p', { className: 'muted', text: 'This panel says why the rules do or do not suggest it. Its size, competitors and marks are in the game’s own Tree tab.' }));
}

export function renderTree(panel, e, onCompare) {
  const f = e.facts;
  clear(panel).append(...[
    el('h2', { id: 'inspect-title', text: f.label + ' · ' + f.speciesName }),
    el('p', { className: 'muted', text: fixed(f.dbhCm) + ' cm DBH, number ' + f.dbhRank + ' of ' + f.livingCount + ' by size · ' + f.crownClass }),
    biggerCompetitors(e),
    ...(f.isCropMark ? markedCrop(e) : answer('crop-verdict', 'Crop candidate?', e.productionCropCandidate, e.cropReason, e.cropGates)),
    ...answer('habitat-verdict', 'Habitat candidate?', e.productionHabitatCandidate, e.habitatReason, e.habitatGates),
    el('div', { className: 'row' }, el('button', { type: 'button', className: 'btn btn-small', id: 'compare-with', text: 'Compare with another tree…', onclick: onCompare })),
  ].filter(Boolean));
}

// Choosing the second tree: click it on the map, press one of the first tree's competitors, or type its name.
export function renderCompareChooser(panel, from, { waiting, onStart, onCancel, onChoose }) {
  clear(panel).append(el('h2', { text: from ? 'Compare ' + from.facts.label + ' with…' : 'Compare two trees' }));
  if (!from) {
    panel.append(el('p', { className: 'muted', text: 'Click the first tree on the map.' }));
    return;
  }
  panel.append(waiting
    ? el('div', { className: 'answer warn', id: 'compare-waiting' }, el('strong', { text: 'Click any tree on the map' }),
      el('p', { text: 'This click only compares: nothing is ticked, marked or felled.' }),
      el('button', { type: 'button', className: 'btn btn-small', id: 'compare-cancel', text: 'Cancel', onclick: onCancel }))
    : el('button', { type: 'button', className: 'btn', id: 'compare-pick', text: 'Pick a tree on the map', onclick: onStart }));
  if (from.topCompetitors.length > 0) {
    panel.append(el('h3', { text: 'Its main competitors' }), el('div', { className: 'chips' }, from.topCompetitors.map((c) =>
      el('button', { type: 'button', className: 'chip', 'data-compare': c.treeId, text: c.rank + ' · ' + c.label + ' · ' + fixed(c.dbhCm) + ' cm', onclick: () => onChoose(c.treeId) }))));
  }
  const input = el('input', { type: 'text', id: 'compare-name', maxlength: '20', placeholder: 'For example R1-2', 'aria-label': 'Name of the tree to compare with' });
  const form = el('form', { className: 'row', id: 'compare-form' }, input, el('button', { type: 'submit', className: 'btn btn-small', text: 'Compare' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value.trim()) onChoose(input.value.trim().replace(/\s+/g, ''));
  });
  panel.append(el('h3', { text: 'Or type its name' }), form, el('p', { className: 'error', id: 'compare-error', role: 'alert' }));
}

export function renderCompare(panel, c, onAgain) {
  clear(panel);
  panel.append(el('h2', { id: 'compare-title', text: c.a.facts.label + ' vs ' + c.b.facts.label }));
  panel.append(el('p', { className: 'muted', text: fixed(c.distanceM, 2) + ' m apart' }));
  for (const v of [c.crop, c.habitat]) {
    const winner = v.winnerTreeId === c.a.facts.treeId ? c.a.facts.label
      : v.winnerTreeId === c.b.facts.treeId ? c.b.facts.label : 'No winner';
    panel.append(el('div', { className: 'answer', 'data-mode': v.mode },
      el('strong', { text: v.mode + ': ' + winner + (v.winnerTreeId ? ' (deciding: ' : ' (main difference: ') + v.decidingKey + ')' }), el('p', { text: v.summary })));
  }
  panel.append(table('compare-table', c.rows.map((r) => [r.metric, r.a, r.b]), ['', c.a.facts.label, c.b.facts.label]));
  panel.append(el('div', { className: 'row' }, el('button', { type: 'button', className: 'btn btn-small', id: 'compare-again', text: 'Compare another pair', onclick: onAgain })));
}

export function renderExtend(panel, x, extendNote) {
  clear(panel);
  panel.append(el('h2', { text: 'Extend Treatment: ' + x.sourceLabel + ' → ' + x.targetLabel }));
  if (extendNote) panel.append(el('p', { className: 'muted', id: 'extend-whatif-note', text: extendNote }));
  panel.append(el('div', { className: 'answer', id: 'extend-status', text: x.status + '. ' + x.statusMessage }));
  if (x.pattern.length > 0) {
    panel.append(el('h3', { text: 'Recipe read from ' + x.sourceLabel }), table('figures', x.pattern.map((r) => [r.metric, r.source])));
  }
  if (x.status !== 'Ready') return;
  panel.append(el('h3', { text: 'Comparability: ' + x.comparability }),
    table('figures', x.comparabilityFigures.map((r) => [r.metric, r.source, r.target]), ['', x.sourceLabel, x.targetLabel]));
  if (x.warnings.length > 0) panel.append(el('h3', { text: 'Warnings' }), el('ul', { className: 'list' }, x.warnings.map((w) => el('li', { text: w }))));
  if (x.reasons.length > 0) panel.append(el('h3', { text: 'Reasons' }), el('ul', { className: 'list' }, x.reasons.map((w) => el('li', { text: w }))));
  panel.append(el('h3', { text: 'Proposals in ' + x.targetLabel + ' (' + x.proposals.length + ')' }));
  panel.append(el('ul', { className: 'list', id: 'extend-proposals' }, x.proposals.map((p) => el('li', null, el('strong', { text: p.kind + ' ' + p.label + ': ' }), p.reason))));
  if (x.shortfalls.length > 0) panel.append(el('h3', { text: 'Shortfalls' }), el('ul', { className: 'list' }, x.shortfalls.map((w) => el('li', { text: w }))));
  if (x.summary.length > 0) panel.append(el('h3', { text: 'Summary' }), table('figures', x.summary.map((r) => [r.metric, r.source])));
}

const signed = (d) => d.cropCandidatesBefore + ' → ' + d.cropCandidatesAfter;

// Always in view above the tabs: what was just done and the two counts, nothing to read through.
export function renderLatest(box, latest, onOpen) {
  clear(box);
  box.hidden = !latest;
  if (!latest) return;
  box.append(el('strong', { text: latest.action }), el('div', { className: 'chips' },
    el('span', { className: 'chip', text: 'Crop candidates ' + signed(latest) }),
    el('span', { className: 'chip', text: 'Habitat ' + latest.habitatCandidatesBefore + ' → ' + latest.habitatCandidatesAfter }),
    latest.entries.length > 0 ? el('button', { type: 'button', className: 'chip', text: 'See which trees', onclick: onOpen }) : null));
}

// Trees as chips, grouped by what happened to them; a chip shows its reason and the tree on the map.
export function treeChips(entries, onPick) {
  const why = el('p', { className: 'muted chip-reason' });
  const box = el('div', { className: 'tree-chips' });
  for (const set of [...new Set(entries.map((e) => e.set))]) {
    for (const [change, word, cls] of [['entered', 'New', 'in'], ['left', 'Gone', 'out']]) {
      const group = entries.filter((e) => e.set === set && e.change === change);
      if (group.length === 0) continue;
      box.append(el('h3', { text: set + ': ' + word.toLowerCase() + ' (' + group.length + ')' }), el('div', { className: 'chips' }, group.map((e) =>
        el('button', { type: 'button', className: 'chip ' + cls, 'data-tree': e.treeId, 'aria-pressed': 'false', text: e.label, onclick: (event) => {
          for (const chip of box.querySelectorAll('button.chip')) chip.setAttribute('aria-pressed', String(chip === event.currentTarget));
          why.textContent = e.label + ': ' + e.reason;
          onPick(e.treeId);
        } }))));
    }
  }
  box.append(why);
  return box;
}

export function renderLog(panel, log, latest, onPick) {
  clear(panel);
  if (log.length === 0) {
    panel.append(el('h2', { text: 'Nothing changed yet' }), el('p', { className: 'muted', text: 'Mark or fell trees, or move on in time, on the map. The candidates that come and go are listed here.' }));
    return;
  }
  if (latest) {
    panel.append(el('h2', { text: latest.action }));
    panel.append(latest.entries.length > 0 ? treeChips(latest.entries, onPick) : el('p', { className: 'muted', text: 'No candidate came or went.' }));
  }
  panel.append(el('h3', { text: 'Everything so far' }));
  for (const entry of log) {
    panel.append(el('div', { className: 'history' }, entry.action,
      el('div', { className: 'muted', text: 'Crop ' + entry.cropCandidatesBefore + ' → ' + entry.cropCandidatesAfter + ' · Habitat ' + entry.habitatCandidatesBefore + ' → ' + entry.habitatCandidatesAfter })));
  }
}

export function renderTags(list, tags, onRemove) {
  clear(list);
  if (tags.length === 0) list.append(el('p', { className: 'muted', id: 'tags-empty', text: 'No notes yet. They are saved with the casebook.' }));
  for (const t of tags) {
    list.append(el('div', { className: 'tag-entry' },
      el('span', null, el('strong', { text: t.label + ': ' + t.tagText }), t.note ? ' — ' + t.note : ''),
      el('button', { type: 'button', className: 'btn btn-small', text: 'Remove', 'aria-label': 'Remove note ' + t.number, onclick: () => onRemove(t.number) })));
  }
}
