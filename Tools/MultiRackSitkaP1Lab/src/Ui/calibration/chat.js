// Chat pane: the model picker (the server's allow-list only), the thread, the live-context indicator, Copy Context
// Bundle and Clear Chat. The server builds the context for every turn; the page sends the typed message
// and, only with the "Send with my screen" button, a picture of the workbench as it looks at that moment.

import { api } from './api.js';
import { byId, el, clear, setStatus } from './dom.js';
import { markdown } from './markdown.js';
import { captureView } from './view.js';
import { initVoice } from './voice.js';

let options = []; // { value, provider, model, kind }
let fallback = '';
let busy = false;
let build = { available: false, status: '' };
let started = ''; // the newest change handed to the builder
let lastPicture = ''; // what the assistant was shown with the newest message

export async function initChat() {
  byId('chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void send();
  });
  byId('chat-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void send();
    }
  });
  byId('chat-send-screen').addEventListener('click', () => void send(true));
  byId('chat-model').addEventListener('change', updateBadge);
  byId('clear-chat').addEventListener('click', () => void clearChat());
  byId('copy-bundle').addEventListener('click', () => void copyBundle());
  byId('bundle-close').addEventListener('click', () => byId('bundle-dialog').close());
  byId('build-cancel').addEventListener('click', () => byId('build-dialog').close());
  byId('build-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void startBuild();
  });
  await loadProviders();
}

async function loadProviders() {
  const select = byId('chat-model');
  clear(select);
  options = [];
  let payload;
  try {
    payload = await api.providers();
  } catch (error) {
    setStatus('Could not list chat models: ' + error.message, true);
    payload = { providers: [], anyAvailable: false, fallback: '' };
  }
  fallback = payload.fallback;
  build = payload.build ?? build;
  initVoice(payload.voice ?? { available: false, status: 'The microphone is not available.' });
  for (const p of payload.providers) {
    const group = el('optgroup', { label: p.label + ' [' + p.kind.toUpperCase() + ']' + (p.available ? '' : ' — unavailable') });
    if (p.available) {
      for (const m of p.models) {
        const value = p.id + '|' + m.id;
        options.push({ value, provider: p.id, model: m.id, kind: p.kind });
        group.append(el('option', { value, text: m.label, title: m.label + ' via ' + p.label }));
      }
    } else {
      group.append(el('option', { value: '', disabled: true, text: p.status }));
    }
    select.append(group);
  }
  if (options.length > 0) select.value = options[0].value;
  updateBadge();
  enableSending(options.length > 0);
  if (options.length === 0) {
    showSystem(fallback);
  }
}

function enableSending(on) {
  byId('chat-send').disabled = !on;
  byId('chat-send-screen').disabled = !on;
}

function selected() {
  const value = byId('chat-model').value;
  return options.find((o) => o.value === value) || null;
}

function updateBadge() {
  const badge = byId('chat-badge');
  const pick = selected();
  badge.className = 'badge' + (pick ? ' ' + pick.kind : '');
  badge.textContent = pick ? pick.kind.toUpperCase() : 'NONE';
  badge.title = pick ? (pick.kind === 'cli' ? 'Runs through the local claude CLI; it can look up every tree and read the source code, nothing else' : pick.kind === 'api' ? 'Calls the provider API with the server key' : 'Test mock') : 'No chat model available';
}

function showSystem(text) {
  const thread = byId('chat-thread');
  thread.append(el('div', { className: 'turn system', id: 'chat-fallback', text }));
}

export function renderThread(turns) {
  const thread = byId('chat-thread');
  clear(thread);
  if (turns.length === 0) {
    thread.append(el('div', { className: 'turn system', text: options.length === 0 ? fallback : 'Ask about any tree by name (R1-2), a comparison, a rule, or how the simulator works.' }));
  }
  for (const t of turns) {
    const mine = t.role === 'user';
    thread.append(el('div', { className: 'turn ' + (mine ? 'user' : 'assistant') },
      el('span', { className: 'turn-who', text: mine ? (t.screen ? 'You · with your screen' : 'You') : 'Assistant' }), mine ? t.text : markdown(t.text)));
  }
  const newest = turns.findLast((t) => t.role === 'user');
  if (newest?.screen && lastPicture) [...thread.querySelectorAll('.turn.user')].at(-1).append(shown(lastPicture));
  const answer = thread.querySelector('.turn.assistant:last-child');
  if (answer) answer.append(buildButton(turns.at(-1).text));
  if (started) thread.append(el('div', { className: 'turn system', id: 'build-started', text: started }));
  // A long reply is read from its start: the newest question goes to the top.
  const question = [...thread.querySelectorAll('.turn.user')].at(-1);
  if (question) thread.scrollTop += question.getBoundingClientRect().top - thread.getBoundingClientRect().top;
}

function buildButton(text) {
  const button = el('button', { type: 'button', className: 'btn', text: 'Build this…', title: build.status, disabled: !build.available });
  button.addEventListener('click', () => {
    byId('build-request').value = text.slice(0, 5000);
    byId('build-error').textContent = '';
    byId('build-dialog').showModal();
  });
  return el('div', { className: 'turn-build' }, button);
}

async function startBuild() {
  const confirm = byId('build-confirm');
  const request = byId('build-request').value.trim();
  if (confirm.disabled || request.length === 0) return;
  confirm.disabled = true;
  confirm.textContent = 'Starting…';
  byId('build-error').textContent = '';
  try {
    const { title } = await api.build(request);
    started = 'Building has started. Open T3 Code and look for “' + title + '”: you can watch it, talk to it, and decide there whether to install the result.';
    document.getElementById('build-started')?.remove();
    const thread = byId('chat-thread');
    thread.append(el('div', { className: 'turn system', id: 'build-started', text: started }));
    thread.scrollTop = thread.scrollHeight;
    byId('build-dialog').close();
  } catch (error) {
    byId('build-error').textContent = 'Not started: ' + error.message;
  } finally {
    confirm.disabled = false;
    confirm.textContent = 'Start building';
  }
}

function shown(picture) {
  return el('details', { className: 'turn-screen' }, el('summary', { text: 'What it saw' }), el('img', { src: picture, alt: 'The workbench as sent to the assistant' }));
}

export function renderLive(live) {
  const parts = [live.standTitle.split(' (')[0] + ', and any tree you name'];
  parts.push(live.selectedLabel ? 'selected ' + live.selectedLabel : 'no tree selected');
  if (live.compareLabel) parts.push('comparing ' + live.compareLabel);
  parts.push(live.cropMarks + ' Crop / ' + live.habitatMarks + ' Habitat / ' + live.pendingFells + ' Fell marks');
  parts.push(live.tagCount + (live.tagCount === 1 ? ' tag' : ' tags'));
  parts.push('Extend: ' + live.extendStatus);
  if (live.latestChange) parts.push('latest: ' + live.latestChange);
  byId('live-text').textContent = parts.join(' · ');
}

async function send(withScreen = false) {
  if (busy) return;
  const pick = selected();
  const input = byId('chat-input');
  const message = input.value.trim();
  if (!pick || message.length === 0) return;
  busy = true;
  enableSending(false);
  const thread = byId('chat-thread');
  thread.append(el('div', { className: 'turn user' }, el('span', { className: 'turn-who', text: 'You' }), message));
  const waiting = el('div', { className: 'turn system', id: 'chat-waiting', text: pick.kind === 'cli' ? 'Looking… this can take a minute or two if it reads the code.' : 'Waiting for ' + pick.model + '…' });
  try {
    const screenId = withScreen ? await sendScreen(waiting) : null;
    thread.append(waiting);
    thread.scrollTop = thread.scrollHeight;
    const result = await api.chat(pick.provider, pick.model, message, screenId);
    if (input.value.trim() === message) input.value = ''; // keep anything typed or spoken meanwhile
    renderThread(result.chat);
    setStatus('Reply received from ' + pick.model + '.');
  } catch (error) {
    waiting.remove();
    thread.append(el('div', { className: 'turn error', text: 'Not sent: ' + error.message }));
    thread.scrollTop = thread.scrollHeight;
  } finally {
    busy = false;
    enableSending(options.length > 0);
  }
}

// A message still goes when the picture cannot be made; the owner is told, so nobody thinks the assistant saw the screen.
async function sendScreen(waiting) {
  lastPicture = '';
  try {
    const picture = await captureView();
    const { screenId } = await api.screen(picture.blob);
    lastPicture = picture.url;
    return screenId;
  } catch (error) {
    waiting.textContent = 'Your screen could not be sent (' + error.message + '), so the assistant only has the tree data. ' + waiting.textContent;
    return null;
  }
}

async function clearChat() {
  try {
    const result = await api.clearChat();
    lastPicture = '';
    started = '';
    renderThread(result.chat);
    setStatus('Chat cleared.');
  } catch (error) {
    setStatus('Could not clear the chat: ' + error.message, true);
  }
}

async function copyBundle() {
  let bundle;
  try {
    bundle = (await api.context()).bundle;
  } catch (error) {
    setStatus('Could not build the context bundle: ' + error.message, true);
    return;
  }
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(bundle);
    setStatus('Context bundle copied (' + bundle.length + ' characters). Paste it into any assistant.');
  } catch {
    const text = byId('bundle-text');
    text.value = bundle;
    byId('bundle-dialog').showModal();
    text.focus();
    text.select();
    setStatus('Clipboard unavailable: the context bundle is shown for copying (' + bundle.length + ' characters).');
  }
}
