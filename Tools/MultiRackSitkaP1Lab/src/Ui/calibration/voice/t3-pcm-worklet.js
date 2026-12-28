// From T3 Code (github.com/pingdotgg/t3code, v0.1.18, apps/web/src/speech/pcmResampler.ts and pcmWorklet.ts, joined), MIT licence: see LICENSE.t3code. Types removed, otherwise unchanged.
const TARGET_RATE = 16_000;
const FIR_TAPS = 63;
// Power-of-2 ring buffer lets the FIR inner loop mask with `& 63` instead of integer `%`.
const HISTORY_SIZE = 64;
const HISTORY_MASK = HISTORY_SIZE - 1;
const PHASES = 64;

// Browsers can deliver microphone samples slightly past ±1; the server rejects those.
const clamp = (sample) => (sample < -1 ? -1 : sample > 1 ? 1 : sample);

/**
 * Low-pass before downsampling, preserving filter and sample phase across capture blocks. Slower
 * rates, such as a Bluetooth headset on its 8 kHz call profile, are interpolated up instead.
 */
class PcmResampler {
                   phases;
                   history;
          scratch = new Float32Array(256);
          position = 0;
          phase = 0;
          previous = 0;
                   ratio;
                   passthrough;

  constructor(sampleRate) {
    if (!(sampleRate > 0)) throw new Error("Invalid microphone sample rate.");
    this.ratio = sampleRate / TARGET_RATE;
    this.passthrough = sampleRate === TARGET_RATE;
    // The first interpolated sample lands on the first input sample.
    if (this.ratio < 1) this.phase = 1;
    const downsampling = sampleRate > TARGET_RATE;
    this.history = new Float32Array(downsampling ? HISTORY_SIZE : 1);
    // Windowed-sinc low-pass sampled at PHASES fractional delays, so each output is filtered at
    // its exact position between input samples. Every row spans all 64 history slots: shifting
    // the 63-tap kernel by a fraction of a sample moves its support one slot later.
    this.phases = new Float32Array(downsampling ? (PHASES + 1) * HISTORY_SIZE : 0);
    if (!downsampling) return;
    const middle = (FIR_TAPS - 1) / 2;
    const cutoff = 7_200 / sampleRate;
    for (let phase = 0; phase <= PHASES; phase++) {
      const row = phase * HISTORY_SIZE;
      let sum = 0;
      for (let tap = 0; tap < HISTORY_SIZE; tap++) {
        const x = tap - middle - phase / PHASES;
        if (Math.abs(x) > middle) continue;
        const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
        const window = 0.54 + 0.46 * Math.cos((Math.PI * x) / middle);
        this.phases[row + tap] = sinc * window;
        sum += sinc * window;
      }
      for (let tap = 0; tap < HISTORY_SIZE; tap++) this.phases[row + tap] /= sum;
    }
  }

  /**
   * Resamples `samples` into an internal reusable scratch buffer and invokes `emit` with the
   * filled view, avoiding per-quantum heap allocations on the real-time AudioWorklet thread.
   */
  pushInto(samples, emit)       {
    const sampleCount = samples.length;
    if (sampleCount === 0) return;
    const maxOutput = this.ratio < 1 ? Math.ceil(sampleCount / this.ratio) + 2 : sampleCount;
    if (this.scratch.length < maxOutput) this.scratch = new Float32Array(maxOutput);
    const out = this.scratch;
    let written = 0;

    if (this.passthrough) {
      for (let i = 0; i < sampleCount; i++) out[written++] = clamp(samples[i] );
      emit(out, written);
      return;
    }

    if (this.ratio < 1) {
      for (let i = 0; i < sampleCount; i++) {
        const sample = samples[i] ;
        const delta = sample - this.previous;
        for (; this.phase <= 1; this.phase += this.ratio)
          out[written++] = clamp(this.previous + delta * this.phase);
        this.phase -= 1;
        this.previous = sample;
      }
      if (written > 0) emit(out, written);
      return;
    }

    const phases = this.phases;
    const history = this.history;
    for (let i = 0; i < sampleCount; i++) {
      history[this.position] = samples[i] ;
      this.phase += 1;
      if (this.phase >= this.ratio) {
        this.phase -= this.ratio;
        // The output instant lies `this.phase` input samples before the newest one.
        const offset = this.phase * PHASES;
        const lower = Math.floor(offset);
        const blend = offset - lower;
        const row = lower * HISTORY_SIZE;
        let value = 0;
        for (let tap = 0; tap < HISTORY_SIZE; tap++) {
          const low = phases[row + tap] ;
          const coefficient = low + (phases[row + HISTORY_SIZE + tap] - low) * blend;
          value += history[(this.position - tap) & HISTORY_MASK] * coefficient;
        }
        out[written++] = clamp(value);
      }
      this.position = (this.position + 1) & HISTORY_MASK;
    }
    if (written > 0) emit(out, written);
  }

  push(samples)               {
    let result = new Float32Array(0);
    this.pushInto(samples, (out, count) => {
      result = out.slice(0, count);
    });
    return result;
  }

  flush() {
    return this.phases.length === 0
      ? new Float32Array(0)
      : this.push(new Float32Array(HISTORY_SIZE - 1));
  }
}

class PcmCaptureProcessor extends AudioWorkletProcessor {
                   resampler = new PcmResampler(sampleRate);
  // 100 ms at 16 kHz: a shorter chunk reaches the recognizer sooner.
          chunk = new Float32Array(1_600);
          monoScratch = new Float32Array(128);
          length = 0;
          recording = false;
          flushed = false;
          levelSamples = 0;
          levelEnergy = 0;
          level = 0;
                   meterOnly;
                   levelInterval = sampleRate / 20;
                   emitChunk = (pcm, count) => {
    this.append(pcm, count);
  };

  constructor(options) {
    super();
    this.meterOnly = options?.processorOptions?.meterOnly === true;
    this.port.onmessage = ({ data }) => {
      if (data === "start") this.recording = true;
      if (data === "stop") {
        this.recording = false;
        if (!this.meterOnly && !this.flushed) {
          const tail = this.resampler.flush();
          if (tail.length > 0) this.append(tail, tail.length);
        }
        this.flushed = true;
        if (this.length) this.publish();
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- AudioWorklet MessagePorts do not accept a target origin
        this.port.postMessage("stopped");
      }
    };
  }

          publish() {
    const pcm = this.chunk.slice(0, this.length);
    this.port.postMessage(pcm, [pcm.buffer]);
    this.length = 0;
  }

          append(pcm, count) {
    let offset = 0;
    while (offset < count) {
      const space = this.chunk.length - this.length;
      const take = Math.min(space, count - offset);
      this.chunk.set(pcm.subarray(offset, offset + take), this.length);
      this.length += take;
      offset += take;
      if (this.length === this.chunk.length) this.publish();
    }
  }

  process(inputs)          {
    if (!this.recording) return true;
    const channels = inputs[0];
    const firstChannel = channels?.[0];
    if (!firstChannel) return true;
    const frames = firstChannel.length;
    let mono;
    if (channels.length === 1) {
      mono = firstChannel;
    } else {
      if (this.monoScratch.length < frames) this.monoScratch = new Float32Array(frames);
      mono = this.monoScratch.subarray(0, frames);
      mono.fill(0);
      const scale = 1 / channels.length;
      for (let ch = 0; ch < channels.length; ch++) {
        const channel = channels[ch] ;
        for (let i = 0; i < frames; i++) mono[i] += channel[i] * scale;
      }
    }
    // Metering must not wait for the transcription chunks.
    for (let i = 0; i < frames; i++) {
      const sample = mono[i] ;
      this.levelEnergy += sample * sample;
      this.levelSamples++;
      if (this.levelSamples >= this.levelInterval) {
        const target = Math.min(1, Math.sqrt(this.levelEnergy / this.levelSamples) * 4);
        // Soften brief peaks without delaying meter updates or transcription.
        const timeConstant = target > this.level ? 0.075 : 0.2;
        const decay = Math.exp(-this.levelSamples / sampleRate / timeConstant);
        this.level = target + (this.level - target) * decay;
        this.port.postMessage(this.level, []);
        this.levelEnergy = 0;
        this.levelSamples = 0;
      }
    }
    if (!this.meterOnly) this.resampler.pushInto(mono, this.emitChunk);
    return true;
  }
}

registerProcessor("t3-pcm-capture", PcmCaptureProcessor);
