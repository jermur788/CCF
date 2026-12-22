// In-Game Encyclopedia panel (UI Redesign Slice 4). It takes the place of the right-hand panel while open, twice as wide:
// a topic list with live search on the left and the article on the right, each scrolling on its own. Presentation only: it
// reads the tutorial's progress through a callback, never sends a command and never changes a woodland, a save or the
// tutorial. Two browser-local preferences are kept, both outside any woodland save and both optional:
//   ccf-encyclopedia-depth  the preferred reading depth (everyday / practical / technical);
//   ccf-encyclopedia-seen   topics already opened, so the guided chapters' "New" badge clears once a topic is read.
// When storage is unavailable or throws, both simply last until the page is closed.
import { FIELD_ICONS, fieldIcon } from '../map/map-key.js';
import { el } from '../dom.js';
import { CATEGORIES, DEPTHS, ENCYCLOPEDIA_TEXT as TEXT, TOPICS } from './topics.js';
import { allTopicIds, guidedTopicIds, introducedBy, relatedTopicIds, searchTopics, setTopicScope, topicById, visibleTopicIds } from './discovery.js';
import { ACTIVE_SCENARIO_SCOPE, isDemo1Scope } from '../store.js';

const DEPTH_KEY = 'ccf-encyclopedia-depth';
const SEEN_KEY = 'ccf-encyclopedia-seen';
const DEPTH_IDS = DEPTHS.map((depth) => depth.id);

const ui = {
  wired: false,
  open: false,
  topicId: null,
  opener: null,
  fallback: null,
  origin: 'woodland',
  stepNumber: null,
  quote: null, // { topicId, text, stepNumber } shown above the article it was opened with
  query: '',
  showAll: false,
  guidedIds: null, // null = every topic is open (no "New" badges)
  depth: 'everyday',
  seen: new Set(),
  readTutorial: () => null,
  onOpenChange: () => {},
};

function readStored(key) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function writeStored(key, value) {
  try { window.localStorage.setItem(key, value); } catch { /* storage unavailable: the choice lasts for this page only */ }
}
function readSeen() {
  try {
    const list = JSON.parse(readStored(SEEN_KEY) || '[]');
    return new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string' && topicById(id)) : []);
  } catch {
    return new Set();
  }
}

const node = (id) => document.getElementById(id);
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));

function categoryLabel(categoryId) {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  return category ? category.label : '';
}

function visibleIds() {
  return visibleTopicIds(ui.guidedIds, ui.showAll);
}

function isMet(topicId) {
  return ui.guidedIds === null || ui.guidedIds.includes(topicId);
}

function isNew(topicId) {
  return ui.guidedIds !== null && ui.guidedIds.includes(topicId) && !ui.seen.has(topicId);
}

function markSeen(topicId) {
  if (ui.seen.has(topicId)) return;
  ui.seen.add(topicId);
  writeStored(SEEN_KEY, JSON.stringify([...ui.seen]));
}

// ---- left pane: the topic list ----------------------------------------------------------------------------------------

function renderList(keepFocus) {
  const box = node('ency-topics');
  const active = document.activeElement;
  const focusedTopic = keepFocus && active && box.contains(active) ? active.getAttribute('data-topic-id') : null;
  const shown = searchTopics(visibleIds(), ui.query);
  const groups = [];
  for (const category of CATEGORIES) {
    // Repair 2: list the scoped topic (Demo 1 titles), in the data order.
    const topics = TOPICS.filter((topic) => topic.category === category.id && shown.includes(topic.id)).map((topic) => topicById(topic.id)).filter(Boolean);
    if (topics.length === 0) continue;
    const items = topics.map((topic) => {
      const current = topic.id === ui.topicId;
      const later = !isMet(topic.id);
      const button = el('button', { type: 'button', class: 'ency-topic' + (current ? ' is-current' : '') + (later ? ' is-later' : ''),
        'data-topic-id': topic.id, 'aria-current': current ? 'true' : null },
        el('span', { class: 'ency-topic-head' },
          el('span', { class: 'ency-topic-title' }, topic.title),
          isNew(topic.id) ? el('span', { class: 'ency-new', 'data-ency-new': '' },
            el('span', { 'aria-hidden': 'true' }, TEXT.newBadge), el('span', { class: 'sr-only' }, ' (' + TEXT.newBadgeLabel + ')')) : null,
          later ? el('span', { class: 'ency-later', 'data-ency-later': '' }, introducedBy(topic.id) || TEXT.outsideScenario) : null),
        el('span', { class: 'ency-topic-sum' }, topic.summary));
      return el('li', null, button);
    });
    groups.push(el('section', { class: 'ency-group', 'data-ency-category': category.id },
      el('h3', { class: 'ency-group-title' }, category.label), el('ul', { class: 'ency-group-list' }, ...items)));
  }
  if (groups.length === 0) groups.push(el('p', { class: 'ency-empty', role: 'status' }, fill(TEXT.noMatch, { query: ui.query.trim() })));
  box.replaceChildren(...groups);
  if (focusedTopic) {
    const again = box.querySelector('[data-topic-id="' + focusedTopic + '"]');
    if (again) again.focus();
  }
  renderFoot();
}

function renderFoot() {
  const foot = node('ency-foot');
  if (ui.guidedIds === null) { foot.replaceChildren(); foot.hidden = true; return; }
  foot.hidden = false;
  const remaining = allTopicIds().length - ui.guidedIds.length;
  const note = ui.showAll ? TEXT.allTopicsShown
    : remaining === 1 ? TEXT.moreTopicsOne : fill(TEXT.moreTopicsMany, { n: remaining });
  const toggle = el('button', { type: 'button', id: 'ency-show-all', class: 'link-button ency-show-all', 'aria-pressed': String(ui.showAll) },
    ui.showAll ? TEXT.showMet : TEXT.showAll);
  foot.replaceChildren(el('p', { class: 'ency-foot-note' }, note), toggle);
}

// ---- right pane: the article ------------------------------------------------------------------------------------------

function renderBlocks(blocks) {
  return blocks.map((block) => {
    if (typeof block === 'string') return el('p', null, block);
    if (block && typeof block.h === 'string') return el('h4', { class: 'ency-subhead' }, block.h);
    if (block && Array.isArray(block.list)) return el('ul', { class: 'ency-list-items' }, ...block.list.map((item) => el('li', null, item)));
    return null;
  });
}

function renderDepth() {
  const topic = topicById(ui.topicId);
  if (!topic) return;
  for (const button of node('ency-article').querySelectorAll('[data-depth]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-depth') === ui.depth));
  }
  const text = node('ency-text');
  if (!text) return;
  text.setAttribute('data-depth', ui.depth);
  text.replaceChildren(...renderBlocks(topic.levels[ui.depth] || []));
  if (topic.id === 'stem-form-icons') {
    text.append(el('ul', { class: 'field-guide' }, ...Object.entries(FIELD_ICONS).map(([key, description]) =>
      el('li', null, fieldIcon(key), el('span', null, description)))));
  }
}

function renderArticle(resetScroll = true) {
  const article = node('ency-article');
  const topic = topicById(ui.topicId);
  if (!topic) { article.replaceChildren(); return; }
  const depthButtons = DEPTHS.map((depth) => el('button', { type: 'button', class: 'ency-depth-btn', 'data-depth': depth.id,
    'aria-pressed': String(depth.id === ui.depth) },
    el('span', { class: 'ency-depth-num', 'aria-hidden': 'true' }, String(depth.number)),
    el('span', { class: 'ency-depth-text' }, el('span', { class: 'ency-depth-label' }, depth.label),
      el('span', { class: 'ency-depth-hint' }, depth.hint))));
  const parts = [
    el('p', { class: 'ency-category', 'data-ency-category-badge': topic.category }, categoryLabel(topic.category)),
    el('h2', { id: 'ency-title', class: 'ency-title', tabindex: '-1' }, topic.title),
    el('div', { class: 'ency-depth', role: 'group', 'aria-label': TEXT.depthLabel }, ...depthButtons),
  ];
  if (ui.quote && ui.quote.topicId === topic.id && ui.quote.text) {
    const label = ui.quote.stepNumber ? fill(TEXT.quoteLabel, { n: ui.quote.stepNumber }) : TEXT.quoteLabelNoStep;
    parts.push(el('aside', { class: 'ency-quote', 'data-ency-quote': '' },
      el('p', { class: 'ency-quote-label' }, label), el('blockquote', null, el('p', null, ui.quote.text))));
  }
  parts.push(el('div', { id: 'ency-text', class: 'ency-text', 'data-depth': ui.depth }));
  const related = relatedTopicIds(topic, visibleIds()).map(topicById);
  if (related.length > 0) {
    parts.push(el('section', { class: 'ency-related', 'aria-labelledby': 'ency-related-title' },
      el('h3', { id: 'ency-related-title', class: 'ency-related-title' }, TEXT.relatedHeading),
      el('ul', { class: 'ency-related-list' }, ...related.map((other) => el('li', null,
        el('button', { type: 'button', class: 'ency-related-btn', 'data-related': other.id }, other.title))))));
  }
  article.replaceChildren(...parts);
  if (resetScroll) article.scrollTop = 0;
  renderDepth();
}

function showTopic(topicId, focusTitle) {
  if (!visibleIds().includes(topicId)) return;
  if (ui.quote && ui.quote.topicId !== topicId) ui.quote = null;
  ui.topicId = topicId;
  markSeen(topicId);
  renderArticle();
  renderList(!focusTitle);
  if (focusTitle) node('ency-title').focus();
}

function setDepth(depthId) {
  if (!DEPTH_IDS.includes(depthId)) return;
  ui.depth = depthId;
  writeStored(DEPTH_KEY, depthId);
  renderDepth();
}

// ---- focus containment ------------------------------------------------------------------------------------------------

function tabbables() {
  const root = node('encyclopedia');
  return Array.from(root.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])')).filter((item) =>
    !item.disabled && item.getClientRects().length > 0 && getComputedStyle(item).visibility !== 'hidden');
}

// Tab and Shift+Tab cycle inside the open panel, wherever focus was (a click on the live map beside it moves focus out).
function onTabKey(event) {
  if (!ui.open || event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  const items = tabbables();
  if (items.length === 0) return;
  const index = items.indexOf(document.activeElement);
  let next;
  if (index < 0) next = event.shiftKey ? items[items.length - 1] : items[0];
  else next = items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length];
  event.preventDefault();
  next.focus();
}

function focusable(item) {
  return Boolean(item && item.isConnected && typeof item.focus === 'function' && item.getClientRects().length > 0 &&
    !item.closest('[hidden]') && !item.closest('[inert]'));
}

// ---- public API (main.js) ---------------------------------------------------------------------------------------------

export function isEncyclopediaOpen() {
  return ui.open;
}

// options: { readTutorial(): tutorial progress copy or null, onOpenChange(open, origin) }
export function initEncyclopedia(options) {
  if (ui.wired) return;
  ui.wired = true;
  // Repair 2: Demo 1 reads the pure-forestry variant of the topics (no money, quote or contractor pages or paragraphs).
  setTopicScope(isDemo1Scope(ACTIVE_SCENARIO_SCOPE) ? 'demo1' : null);
  if (options && typeof options.readTutorial === 'function') ui.readTutorial = options.readTutorial;
  if (options && typeof options.onOpenChange === 'function') ui.onOpenChange = options.onOpenChange;
  const stored = readStored(DEPTH_KEY);
  ui.depth = DEPTH_IDS.includes(stored) ? stored : 'everyday';
  ui.seen = readSeen();
  const panel = node('encyclopedia');
  const search = node('ency-search');
  if (!panel || !search) return;
  node('ency-heading').textContent = TEXT.heading;
  const searchLabel = document.querySelector('label[for="ency-search"]');
  if (searchLabel) searchLabel.textContent = TEXT.searchLabel;
  const nav = panel.querySelector('.ency-nav');
  if (nav) nav.setAttribute('aria-label', TEXT.listLabel);
  search.setAttribute('placeholder', TEXT.searchPlaceholder);
  search.addEventListener('input', () => { ui.query = search.value; renderList(false); });
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = node('ency-topics').querySelector('[data-topic-id]');
    if (first) showTopic(first.getAttribute('data-topic-id'), false);
  });
  panel.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const topicButton = target.closest('[data-topic-id]');
    if (topicButton) { showTopic(topicButton.getAttribute('data-topic-id'), false); return; }
    const depthButton = target.closest('[data-depth]');
    if (depthButton && depthButton.localName === 'button') { setDepth(depthButton.getAttribute('data-depth')); return; }
    const relatedButton = target.closest('[data-related]');
    if (relatedButton) { showTopic(relatedButton.getAttribute('data-related'), true); return; }
    if (target.closest('#ency-show-all')) {
      ui.showAll = !ui.showAll;
      const ids = visibleIds();
      if (ids.includes(ui.topicId)) {
        renderArticle(false);
        renderList(false);
      } else {
        showTopic(ids[0], false);
      }
      node('ency-show-all').focus();
      return;
    }
    if (target.closest('#ency-close')) {
      // The outside-click handler must not dismiss a popup that closing the panel has just restored.
      event.stopPropagation();
      closeEncyclopedia(true);
    }
  });
  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', onTabKey, true);
}

// options: { topicId, opener, fallback(), origin: 'woodland' | 'start' | 'tutorial', stepNumber, quote }
export function openEncyclopedia(options = {}) {
  const panel = node('encyclopedia');
  if (!panel) return false;
  const origin = options.origin === 'start' || options.origin === 'tutorial' ? options.origin : 'woodland';
  // The Starting Menu always opens every topic. Otherwise the running guided chapter decides.
  const guidedIds = origin === 'start' ? null : guidedTopicIds(ui.readTutorial());
  const ids = visibleTopicIds(guidedIds);
  const requested = options.topicId || null;
  if (requested && !ids.includes(requested)) return false;

  ui.origin = origin;
  ui.opener = options.opener || (document.activeElement !== document.body ? document.activeElement : null);
  ui.fallback = typeof options.fallback === 'function' ? options.fallback : null;
  ui.stepNumber = Number.isInteger(options.stepNumber) ? options.stepNumber : null;
  ui.guidedIds = guidedIds;
  ui.showAll = false;
  ui.query = '';
  node('ency-search').value = '';
  ui.quote = requested && options.quote ? { topicId: requested, text: String(options.quote), stepNumber: ui.stepNumber } : null;
  const fallbackTopic = ids.includes(ui.topicId) ? ui.topicId : ids[0];
  const closeLabel = origin === 'start' ? TEXT.backToMenu
    : origin === 'tutorial' && ui.stepNumber ? fill(TEXT.backToStep, { n: ui.stepNumber }) : TEXT.backToWoodland;
  node('ency-close-label').textContent = closeLabel;
  node('ency-scope').textContent = ui.guidedIds === null ? TEXT.scopeAll : TEXT.scopeGuided;
  panel.setAttribute('data-origin', origin);
  if (origin === 'start') panel.setAttribute('aria-modal', 'true');
  panel.hidden = false;
  ui.open = true;
  document.body.setAttribute('data-encyclopedia', 'open');
  ui.onOpenChange(true, origin);
  showTopic(requested || fallbackTopic, Boolean(requested));
  if (!requested) node('ency-search').focus();
  return true;
}

// Closes the panel. With restoreFocus, focus returns to the control that opened it (or, if a re-render replaced that control,
// to the same control drawn again).
export function closeEncyclopedia(restoreFocus) {
  const panel = node('encyclopedia');
  if (!ui.open || !panel) return false;
  panel.hidden = true;
  panel.removeAttribute('aria-modal');
  ui.open = false;
  document.body.removeAttribute('data-encyclopedia');
  ui.onOpenChange(false, ui.origin);
  const opener = ui.opener;
  const fallback = ui.fallback;
  ui.opener = null;
  ui.fallback = null;
  if (restoreFocus) {
    let target = focusable(opener) ? opener : null;
    if (!target && fallback) {
      const again = fallback();
      if (focusable(again)) target = again;
    }
    if (!target && focusable(node('encyclopedia-open'))) target = node('encyclopedia-open');
    if (target) target.focus();
  }
  return true;
}
