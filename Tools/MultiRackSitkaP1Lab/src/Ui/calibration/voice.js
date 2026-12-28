// The microphone button: press to speak, press again to stop, and the words are added to the message box to check before
// sending. The recording goes only to the workbench's own server on this computer, which runs T3 Code's voice engine.

import { api } from './api.js';
import { byId, setStatus } from './dom.js';

const MOST_MS = 180_000;
let recording = null; // { stream, context, node, chunks, stopped, timer }
let working = false;

export function initVoice(status) {
  const button = byId('chat-mic');
  button.title = status.status;
  button.addEventListener('click', () => {
    if (!status.available) setStatus(status.status, true);
    else if (recording) void finish();
    else if (!working) void begin();
  });
}

function show(text, listening = false) {
  const button = byId('chat-mic');
  button.textContent = text;
  button.setAttribute('aria-pressed', String(listening));
  byId('chat-mic-level').hidden = !listening;
  byId('chat-mic-level').value = 0;
}

async function begin() {
  working = true;
  let stream = null;
  let context = null;
  try {
    show('Starting…');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    context = new AudioContext();
    await context.audioWorklet.addModule('calibration/voice-worklet.js');
    const node = new AudioWorkletNode(context, 't3-pcm-capture');
    const chunks = [];
    const stopped = new Promise((resolve) => {
      node.port.onmessage = ({ data }) => {
        if (data === 'stopped') resolve();
        else if (typeof data === 'number') byId('chat-mic-level').value = data;
        else chunks.push(data);
      };
    });
    context.createMediaStreamSource(stream).connect(node);
    node.connect(context.destination); // silent: the node writes no sound, but browsers only run nodes that lead somewhere
    await context.resume();
    node.port.postMessage('start');
    recording = { stream, context, node, chunks, stopped, timer: setTimeout(() => void finish(), MOST_MS) };
    show('■ Stop', true);
    setStatus('Listening. Press Stop when you have finished.');
    api.voice([]).catch(() => {}); // gets the engine ready while the owner talks; a real failure shows at Stop
  } catch (error) {
    release(stream, context);
    show('🎤 Speak');
    setStatus(error.name === 'NotAllowedError' ? 'The browser did not allow the microphone. Allow it for this page, then try again.'
      : error.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone could not start: ' + error.message, true);
  } finally {
    working = false;
  }
}

async function finish() {
  const { stream, context, node, chunks, stopped, timer } = recording;
  recording = null;
  working = true;
  clearTimeout(timer);
  show('Writing it down…');
  try {
    node.port.postMessage('stop');
    await Promise.race([stopped, new Promise((resolve) => setTimeout(resolve, 1000))]);
    release(stream, context);
    const { text } = chunks.length > 0 ? await api.voice(chunks) : { text: '' };
    if (text) {
      insert(text);
      setStatus('Check the words, then send.');
    } else setStatus('No words were heard. Check that the right microphone is on, then try again.', true);
  } catch (error) {
    setStatus('Not written down: ' + error.message, true);
  } finally {
    release(stream, context);
    working = false;
    show('🎤 Speak');
  }
}

function release(stream, context) {
  stream?.getTracks().forEach((track) => track.stop());
  if (context && context.state !== 'closed') void context.close();
}

function insert(text) {
  const input = byId('chat-input');
  const before = input.value.slice(0, input.selectionStart);
  const after = input.value.slice(input.selectionEnd);
  const words = (before && !/\s$/.test(before) ? ' ' : '') + text + (after && !/^\s/.test(after) ? ' ' : '');
  input.setRangeText(words, input.selectionStart, input.selectionEnd, 'end');
  input.focus();
}
