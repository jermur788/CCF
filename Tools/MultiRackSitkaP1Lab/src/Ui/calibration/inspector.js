// Inspector panels: the gate checklist, the A-vs-B table, the Extend recipe card, the change log and the tags. All text
// comes from the server's engine explanations; nothing is computed here.

import { el, clear, table } from './dom.js';

const ICON = { Pass: '✓', Fail: '✗', Info: 'i', NotApplicable: '–' };
const CLASS = { Pass: 'pass', Fail: 'fail', Info: 'info', NotApplicable: 'na' };

function fixed(n, digits = 1) {
  return Number.isFinite(n) ? n.toFixed(digits) : String(n);
}

function gateList(gates) {
  const list = el('ol', { className: 'gates' });
  for (const g of gates) {
    if (g.key === 'verdict') continue;
    list.append(el('li', { className: 'gate ' + (CLASS[g.outcome] || 'info'), 'data-gate': g.key },
      el('span', { className: 'gate-icon', 'aria-label': g.outcome, text: ICON[g.outcome] || '?' }),
      el('span', { className: 'gate-title', text: g.title }),
      el('span', { className: 'gate-detail', text: g.detail })));
  }
  return list;
}

// The tree's current marks in words (display only; the flags come from the server).
function marksText(f) {
  return f.isCropMark ? 'Retained Crop Tree' : f.isHabitatMark ? 'Retained Habitat Tree' : f.isPendingFell ? 'Pending Fell' : 'No marks';
}

function verdictPill(label, yes) {
  return el('span', { className: 'pill ' + (yes ? 'yes' : 'no'), text: label });
}

export function renderTreeEmpty(panel) {
  clear(panel).append(
    el('h2', { text: 'No tree selected' }),
    el('p', { className: 'muted', text: 'Click a tree on the map to see every gate the engine applied to it. Shift+Click a second tree (or use Compare with…) to see why one beat the other.' }));
}

export function renderTree(panel, e, mode) {
  const f = e.facts;
  clear(panel);
  panel.append(el('h2', { id: 'inspect-title', text: f.label + ' — ' + f.rackLabel }));
  panel.append(el('div', { className: 'verdicts' },
    verdictPill(e.productionCropCandidate ? 'Crop candidate' : 'Not a Crop candidate', e.productionCropCandidate),
    verdictPill(e.productionHabitatCandidate ? 'Habitat candidate' : 'Not a Habitat candidate', e.productionHabitatCandidate),
    verdictPill(marksText(f), f.isCropMark || f.isHabitatMark || f.isPendingFell)));
  panel.append(table('facts', [
    ['Tree ID', f.treeId],
    ['DBH', fixed(f.dbhCm) + ' cm (rank ' + f.dbhRank + ' of ' + f.livingCount + ')'],
    ['Height', fixed(f.heightM) + ' m (' + Math.round(f.relativeHeight * 100) + '% of top height)'],
    ['Crown radius', fixed(f.crownRadiusM, 2) + ' m'],
    ['Crown class', f.crownClass],
    ['Stem form / quality', f.stemForm + ', ' + f.qualityClass],
    ['Species', f.speciesName],
    ['Position', 'x ' + fixed(f.xm, 2) + ' m, z ' + fixed(f.zm, 2) + ' m'],
  ]));

  const crop = [el('h3', { text: 'Crop Tree gates' }),
    el('div', { className: 'verdict-box', id: 'crop-verdict', text: e.cropVerdict + '. ' + e.cropReason }),
    gateList(e.cropGates)];
  const habitat = [el('h3', { text: 'Habitat Tree gates' }),
    el('div', { className: 'verdict-box', id: 'habitat-verdict', text: e.habitatVerdict + '. ' + e.habitatReason }),
    gateList(e.habitatGates)];
  if (mode === 'habitat') {
    panel.append(...habitat, el('details', null, el('summary', { text: 'Crop Tree gates' }), ...crop.slice(1)));
  } else {
    panel.append(...crop, el('details', { open: mode === 'extend' }, el('summary', { text: 'Habitat Tree gates' }), ...habitat.slice(1)));
  }
  panel.append(el('h3', { text: 'Competitor role' }), el('p', { text: e.competitorSummary }));
  if (e.competitorOf.length > 0) {
    panel.append(table('figures', e.competitorOf.map((c) => [
      c.cropTreeLabel + (c.cropIsRetained ? ' (retained)' : ' (candidate)'),
      fixed(c.distanceM, 1) + ' m · ' + fixed(c.sharePercent, 1) + '% · ' + c.strength + ' (rank ' + c.rank + ' of ' + c.neighbourCount + ')',
    ])));
  }
}

export function renderCompareEmpty(panel) {
  clear(panel).append(
    el('h2', { text: 'Compare two trees' }),
    el('p', { className: 'muted', text: 'Select a tree, then Shift+Click another (or press Compare with… and click it). The engine’s own rules decide which one wins and why.' }));
}

export function renderCompare(panel, c) {
  clear(panel);
  panel.append(el('h2', { id: 'compare-title', text: c.a.facts.label + ' vs ' + c.b.facts.label }));
  panel.append(el('p', { className: 'muted', text: fixed(c.distanceM, 2) + ' m apart' }));
  for (const v of [c.crop, c.habitat]) {
    const winner = v.winnerTreeId === c.a.facts.treeId ? c.a.facts.label
      : v.winnerTreeId === c.b.facts.treeId ? c.b.facts.label : 'No winner';
    panel.append(el('div', { className: 'verdict-box', 'data-mode': v.mode },
      el('strong', { text: v.mode + ': ' + winner + (v.winnerTreeId ? ' (deciding: ' : ' (main difference: ') + v.decidingKey + ')' }), el('br'), v.summary));
  }
  panel.append(table('compare-table', c.rows.map((r) => [r.metric, r.a, r.b]), ['', c.a.facts.label, c.b.facts.label]));
}

export function renderExtend(panel, x, extendNote) {
  clear(panel);
  panel.append(el('h2', { text: 'Extend Treatment: ' + x.sourceLabel + ' → ' + x.targetLabel }));
  if (extendNote) panel.append(el('p', { className: 'muted', id: 'extend-whatif-note', text: extendNote }));
  panel.append(el('div', { className: 'verdict-box', id: 'extend-status', text: x.status + '. ' + x.statusMessage }));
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

export function deltaLines(delta) {
  return delta.entries.map((d) => d.set + ' ' + d.change.toLowerCase() + ': ' + d.label + ' — ' + d.reason);
}

export function renderLog(panel, log, latest) {
  clear(panel);
  panel.append(el('h2', { text: 'What just changed' }));
  if (!latest) panel.append(el('p', { className: 'muted', text: 'No change yet. Mark, fell or clear a tree to see what enters or leaves each set.' }));
  else {
    panel.append(el('div', { className: 'verdict-box', id: 'log-latest', text: latest.headline }));
    panel.append(el('p', { className: 'muted', id: 'log-rules', text: 'Read under: ' + latest.rules }));
    panel.append(table('figures', [
      ['Crop candidates', latest.cropCandidatesBefore + ' → ' + latest.cropCandidatesAfter],
      ['Habitat candidates', latest.habitatCandidatesBefore + ' → ' + latest.habitatCandidatesAfter],
      ['Extend preview', latest.extendStatusBefore + ' → ' + latest.extendStatusAfter],
    ]));
    const lines = deltaLines(latest);
    panel.append(el('ul', { className: 'list' }, lines.length > 0 ? lines.map((t) => el('li', { text: t })) : el('li', { text: 'No candidate entered or left.' })));
  }
  if (log.length > 0) {
    panel.append(el('h3', { text: 'History (newest first)' }));
    for (const entry of log) {
      panel.append(el('div', { className: 'log-entry' },
        el('strong', { text: entry.number + '. ' + entry.action }), el('br'), entry.headline));
    }
  }
}

export function renderTags(panel, tags, onRemove) {
  clear(panel);
  panel.append(el('h2', { text: 'Owner tags and notes' }));
  panel.append(el('p', { className: 'muted', text: 'Tags record where you disagree with the engine. They are saved in the casebook and sent to the chat as data.' }));
  if (tags.length === 0) {
    panel.append(el('p', { className: 'muted', id: 'tags-empty', text: 'No tags yet.' }));
    return;
  }
  const list = el('div', { id: 'tags-list' });
  for (const t of tags) {
    list.append(el('div', { className: 'tag-entry' },
      el('span', null, el('strong', { text: '#' + t.number + ' ' + t.label + ': ' + t.tagText }), t.note ? ' — ' + t.note : ''),
      el('button', { type: 'button', className: 'btn btn-small', text: 'Remove', 'aria-label': 'Remove tag ' + t.number, onclick: () => onRemove(t.number) })));
  }
  panel.append(list);
}
