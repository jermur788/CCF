// A stand-in for the owner's T3 Code folder: its `t3` command and its program (the voice engine). It writes down what it was
// given and answers like the real one. No thread is started and no speech model is loaded.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function fakeT3(folder) {
  const program = join(folder, 'program');
  const seen = join(folder, 'thread.json');
  const fail = join(folder, 'fail');
  await mkdir(join(folder, 'bin'), { recursive: true });
  await mkdir(join(folder, 'userdata', 'speech', 'models'), { recursive: true });
  for (const model of ['speech.gguf', 'silence-vad.gguf']) await writeFile(join(folder, 'userdata', 'speech', 'models', model), '');
  await writeFile(join(folder, 'bin', 't3'), `#!/bin/sh\napp='${program}'\nexec "$app" "$@"\n`, { mode: 0o755 });
  await writeFile(program, `#!${process.execPath}
const fs = require('fs');
const args = process.argv.slice(2);
const secrets = Object.keys(process.env).filter((k) => /KEY|TOKEN|SECRET/.test(k));
if (args[0] === 'thread') {
  if (fs.existsSync(${JSON.stringify(fail)})) process.exit(1);
  fs.writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ args, secrets, brief: fs.readFileSync(0, 'utf8') }));
  console.log(JSON.stringify({ threadId: 'stand-in' }));
} else {
  const good = args[0].endsWith('/voice/host.mjs') && fs.existsSync(args[0]) && args[1].endsWith('/speech.gguf') && args[2].endsWith('/silence-vad.gguf') &&
    process.env.ELECTRON_RUN_AS_NODE === '1' && secrets.length === 0;
  console.log(JSON.stringify(good ? { ready: true } : { wrong: args }));
  let held = Buffer.alloc(0);
  process.stdin.on('data', (chunk) => {
    held = Buffer.concat([held, chunk]);
    while (held.length >= 4 && held.length >= 4 + held.readUInt32LE(0)) {
      const samples = held.readUInt32LE(0) / 4;
      let loudest = 0;
      for (let i = 0; i < samples; i++) loudest = Math.max(loudest, Math.abs(held.readFloatLE(4 + 4 * i)));
      held = held.subarray(4 + 4 * samples);
      if (samples === 7) process.exit(1); // a test's way to make the engine stop halfway
      console.log(JSON.stringify({ text: 'heard ' + (samples / 16000).toFixed(1) + ' seconds, ' + (loudest > 0.01 ? 'with sound' : 'silent') + ', engine ' + process.pid }));
    }
  });
  process.stdin.on('end', () => process.exit(0));
}
`, { mode: 0o755 });
  return { folder, thread: async () => JSON.parse(await readFile(seen, 'utf8')), refuse: () => writeFile(fail, '') };
}
