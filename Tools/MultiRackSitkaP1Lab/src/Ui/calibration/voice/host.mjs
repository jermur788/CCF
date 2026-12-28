// Speech to text for the Calibration Workbench: T3 Code's own dictation script and speech library, run by T3 Code's own
// program (ELECTRON_RUN_AS_NODE), with the voice model the owner already downloaded there. Everything stays on this computer.
//
// The workbench server starts it as: t3code host.mjs <model.gguf> [vad.gguf]. Each recording arrives on stdin as a 4-byte
// little-endian length and that many bytes of 16 kHz mono 32-bit float sound; each answer is one JSON line on stdout.

import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSpeechAudio } from './t3-audio.js';
import { removeSpeechFillerWords } from './t3-filler-words.js';

const [, , path, vadPath] = process.argv;
const answer = (reply) => process.stdout.write(JSON.stringify(reply) + '\n');
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

// T3's script talks to its parent through process.send and process messages; here the parent is this file.
let settle = null;
process.send = (reply) => { settle?.(reply); return true; };
const ask = (message) => new Promise((resolve, reject) => {
  settle = (reply) => (reply.ok ? resolve(reply) : reject(new Error(reply.error)));
  process.emit('message', message);
});
const AsyncFunction = (async () => {}).constructor;
const t3 = pathToFileURL(join(dirname(process.execPath), 'resources', 'app.asar', 'apps', 'server', 'dist', 'server.mjs')).href;
await new AsyncFunction('baseUrl', 'createSpeechAudio', read('./t3-load-speech.js') + read('./t3-dictation.js'))(t3, createSpeechAudio);

const cores = availableParallelism();
const load = (acceleration) => ask({ kind: 'load', path, vadPath, acceleration, nThreads: Math.min(cores, Math.max(2, Math.floor(cores / 2))) });
try {
  const loaded = await load(process.env.CCF_VOICE_BACKEND || 'auto').catch(() => load('cpu'));
  // The first recording on a graphics card is slow, so a second of nothing goes first while the owner is still talking.
  await ask({ kind: 'transcribe', pcm: new Float32Array(16_000), options: {}, filterSilence: false }).catch(() => {});
  answer({ ready: true, backend: loaded.backend });
} catch (error) {
  console.error(error);
  process.exit(1);
}

let held = Buffer.alloc(0);
for await (const chunk of process.stdin) {
  held = Buffer.concat([held, chunk]);
  while (held.length >= 4 && held.length >= 4 + held.readUInt32LE(0)) {
    const size = held.readUInt32LE(0);
    const pcm = new Float32Array(new Uint8Array(held.subarray(4, 4 + size)).buffer);
    held = held.subarray(4 + size);
    try {
      const { text } = await ask({ kind: 'transcribe', pcm, options: {}, vadPath, filterSilence: true });
      answer({ text: removeSpeechFillerWords(text, 'en') });
    } catch (error) {
      console.error(error);
      answer({ failed: true });
    }
  }
}
process.kill(process.pid, 'SIGKILL'); // leaving normally under the native library can crash (T3 Code does the same)
