/**
 * Studio-Grade Web Audio Soundtrack Engine + Custom Audio Track Mixer
 * - 6 multi-layered, lookahead-sequenced Reel soundtracks (drums, sub bass, sidechained pads,
 *   plucks/Rhodes/arps, stereo hall reverb, ping-pong delay & master glue compressor)
 * - Custom user MP3 / WAV / M4A song upload with start-offset trimming
 * - Pipes live to speakers AND directly into MediaRecorder for 1080p MP4 Reel export!
 */

export const AUDIO_TRACKS = [
  { id: 'none', name: 'Silent', genre: 'No Music', bpm: null, desc: 'Export video without audio' },
  {
    id: 'horizon',
    name: 'Golden Hour Chill',
    genre: 'Tropical House',
    bpm: 108,
    desc: 'Warm sunset chords, marimba plucks & deep groove',
  },
  {
    id: 'wanderlust',
    name: 'Tokyo Midnight',
    genre: 'Chillhop Lo-Fi',
    bpm: 84,
    desc: 'Dreamy electric Rhodes, dusty groove & mellow bass',
  },
  {
    id: 'pulse',
    name: 'Neon Autobahn',
    genre: 'Synthwave',
    bpm: 118,
    desc: 'Driving analog bass, shimmering arps & 80s drums',
  },
  {
    id: 'odyssey',
    name: 'Himalayan Odyssey',
    genre: 'Epic Cinematic',
    bpm: 96,
    desc: 'Soaring orchestral strings, piano arps & deep taikos',
  },
  {
    id: 'tropics',
    name: 'Island Breeze',
    genre: 'Afro-Chill',
    bpm: 102,
    desc: 'Bouncy island shakers, acoustic plucks & warm sub',
  },
  {
    id: 'hyperdrive',
    name: 'Jetlag Drive',
    genre: 'Upbeat House',
    bpm: 124,
    desc: 'High-energy travel cut beat, punchy kick & synth hook',
  },
];

// MIDI note number -> frequency in Hz
function mtof(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 4-bar chord & melody blueprints for each track (16 steps per bar = 64 steps per loop)
const TRACK_PATTERNS = {
  horizon: {
    bpm: 108,
    swing: 0.04,
    chords: [
      [53, 57, 60, 64, 67], // Fmaj9
      [55, 59, 62, 67, 69], // G6/9
      [57, 60, 64, 67, 71], // Am9
      [52, 55, 59, 64, 67], // Em7
    ],
    bass: [41, 43, 45, 40],
    // 16-step marimba melody offsets (MIDI notes, null = rest) per bar
    melody: [
      [76, null, null, 72, null, null, 74, null, 76, null, 79, null, null, 76, 74, null],
      [74, null, null, 71, null, null, 72, null, 74, null, 79, null, null, 76, 74, null],
      [76, null, null, 72, null, null, 76, null, 79, null, 81, null, null, 79, 76, null],
      [74, null, 76, null, 79, null, 76, null, 74, null, 72, null, 71, null, null, null],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 0.7, 0, 0, 0, 0.8, 0.35, 0, 0, 0.75, 0, 0, 0, 0.85, 0.4],
    bassPattern: [1, 0, 0, 0.7, 0, 0, 0.8, 0, 1, 0, 0, 0.6, 0, 0, 0.75, 0],
    style: 'tropical',
  },

  wanderlust: {
    bpm: 84,
    swing: 0.14,
    chords: [
      [60, 64, 67, 71, 74], // Cmaj9
      [57, 60, 64, 67, 71], // Am9
      [53, 57, 60, 64, 67], // Fmaj9
      [55, 59, 62, 65, 69], // G13
    ],
    bass: [36, 33, 41, 43],
    melody: [
      [null, null, 79, null, 76, null, null, 74, null, null, 72, null, null, 74, 76, null],
      [null, null, 76, null, 72, null, null, 71, null, null, 69, null, null, 71, 72, null],
      [null, null, 76, null, 74, null, null, 72, null, null, 69, null, 72, null, 74, null],
      [null, null, 74, null, 71, null, null, 67, null, null, 71, null, 74, null, null, null],
    ],
    kick: [1, 0, 0, 0, 0, 0, 0, 0.55, 0, 0, 0.9, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0.25],
    hat: [0.55, 0, 0.4, 0.25, 0.6, 0, 0.45, 0, 0.55, 0, 0.45, 0.3, 0.6, 0, 0.45, 0.2],
    bassPattern: [1, 0, 0, 0, 0, 0, 0.7, 0, 0, 0, 0.85, 0, 0, 0, 0.55, 0],
    style: 'lofi',
  },

  pulse: {
    bpm: 118,
    swing: 0,
    chords: [
      [50, 57, 62, 65, 69], // Dm9
      [46, 53, 58, 62, 65], // Bbmaj7
      [48, 55, 60, 64, 67], // C
      [45, 52, 57, 60, 64], // Am
    ],
    bass: [38, 34, 36, 33],
    melody: [
      [69, 74, 77, 81, 77, 74, 69, 74, 77, 81, 86, 81, 77, 74, 69, 74],
      [65, 70, 74, 77, 74, 70, 65, 70, 74, 77, 82, 77, 74, 70, 65, 70],
      [67, 72, 76, 79, 76, 72, 67, 72, 76, 79, 84, 79, 76, 72, 67, 72],
      [64, 69, 72, 76, 72, 69, 64, 69, 72, 76, 81, 76, 72, 69, 64, 69],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.4, 0.2, 0.75, 0.25, 0.4, 0.2, 0.75, 0.3, 0.4, 0.2, 0.75, 0.25, 0.4, 0.2, 0.85, 0.45],
    bassPattern: [1, 0.65, 0.85, 0.65, 1, 0.65, 0.85, 0.65, 1, 0.65, 0.85, 0.65, 1, 0.65, 0.85, 0.75],
    style: 'synthwave',
  },

  odyssey: {
    bpm: 96,
    swing: 0,
    chords: [
      [48, 55, 60, 63, 67], // Cm
      [44, 51, 56, 60, 67], // Abmaj7
      [46, 53, 58, 62, 65], // Bb
      [43, 50, 55, 58, 62], // Gm
    ],
    bass: [36, 32, 34, 31],
    melody: [
      [72, null, 75, null, 79, null, 75, null, 72, null, 79, null, 84, null, 79, null],
      [72, null, 75, null, 79, null, 75, null, 68, null, 75, null, 80, null, 79, null],
      [74, null, 77, null, 82, null, 77, null, 74, null, 77, null, 82, null, 79, null],
      [74, null, 79, null, 82, null, 79, null, 74, null, 70, null, 74, null, 79, null],
    ],
    kick: [1, 0, 0, 0, 0, 0, 0.65, 0, 0.9, 0, 0, 0.5, 0, 0, 0.75, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0],
    hat: [0.35, 0, 0.25, 0, 0.4, 0, 0.25, 0, 0.35, 0, 0.3, 0, 0.45, 0, 0.35, 0.25],
    bassPattern: [1, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0],
    style: 'cinematic',
  },

  tropics: {
    bpm: 102,
    swing: 0.08,
    chords: [
      [52, 56, 59, 64, 68], // E
      [49, 52, 56, 61, 64], // C#m7
      [45, 49, 52, 57, 61], // A
      [47, 51, 54, 59, 63], // B
    ],
    bass: [40, 37, 33, 35],
    melody: [
      [76, null, null, 73, null, null, 71, null, null, 73, null, 76, null, null, 80, null],
      [76, null, null, 73, null, null, 71, null, null, 68, null, 71, null, null, 73, null],
      [73, null, null, 71, null, null, 69, null, null, 71, null, 73, null, null, 76, null],
      [75, null, null, 71, null, null, 73, null, 75, null, 78, null, null, 76, 75, null],
    ],
    kick: [1, 0, 0, 0, 0, 0, 0.8, 0, 1, 0, 0, 0, 0, 0, 0.75, 0],
    clap: [0, 0, 0, 0.7, 0, 0, 0, 0, 0, 0, 0.75, 0, 0, 0, 0, 0],
    hat: [0.6, 0.25, 0.7, 0.3, 0.6, 0.25, 0.75, 0.35, 0.6, 0.25, 0.7, 0.3, 0.65, 0.3, 0.8, 0.4],
    bassPattern: [1, 0, 0, 0.8, 0, 0, 0.85, 0, 0, 0, 0.8, 0, 0, 0, 0.7, 0],
    style: 'afro',
  },

  hyperdrive: {
    bpm: 124,
    swing: 0,
    chords: [
      [45, 52, 57, 60, 64], // Am
      [41, 48, 53, 57, 60], // F
      [48, 55, 60, 64, 67], // C
      [43, 50, 55, 59, 62], // G
    ],
    bass: [33, 29, 36, 31],
    melody: [
      [81, null, 79, 76, null, 79, null, 76, 72, null, 76, null, 79, null, 76, null],
      [77, null, 76, 72, null, 76, null, 72, 69, null, 72, null, 76, null, 72, null],
      [79, null, 76, 72, null, 76, null, 79, 84, null, 81, null, 79, null, 76, null],
      [79, null, 74, 71, null, 74, null, 79, 83, null, 79, null, 76, null, 74, null],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.35],
    hat: [0.3, 0.25, 0.9, 0.3, 0.35, 0.25, 0.9, 0.4, 0.3, 0.25, 0.9, 0.3, 0.35, 0.45, 0.95, 0.55],
    bassPattern: [0, 0, 0.95, 0, 0, 0, 0.95, 0, 0, 0, 0.95, 0, 0, 0.6, 0.95, 0],
    style: 'house',
  },
};

function createReverbImpulse(ctx, seconds = 2.1, decay = 2.4) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      // Gentle lowpass damping so reverb sounds like a warm studio hall, not metallic hiss
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env;
    }
  }
  return impulse;
}

function createNoiseBuffer(ctx, seconds = 1.5) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function createWarmClipperCurve() {
  const n = 512;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 1.8);
  }
  return curve;
}

class TravelAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.sidechainGain = null;
    this.reverbSend = null;
    this.delaySend = null;
    this.destNode = null;
    this.noiseBuffer = null;
    this.clipCurve = null;

    this.schedulerId = null;
    this.isPlaying = false;
    this.activeTrackId = null;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.volume = 0.8;

    // Custom uploaded MP3 / WAV / M4A track state
    this.customBuffer = null;
    this.customMeta = null; // { name, duration }
    this.customSource = null;
    this.customGain = null;
    this.customStartOffset = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master studio bus: masterGain -> glue compressor -> speakers + MediaRecorder stream
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.62 * this.volume;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.14;

      this.destNode = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.compressor);
      this.compressor.connect(ctx.destination);
      this.compressor.connect(this.destNode);

      // Sidechain pump bus (pads & synths duck subtly on kick hits!)
      this.sidechainGain = ctx.createGain();
      this.sidechainGain.gain.value = 1.0;
      this.sidechainGain.connect(this.masterGain);

      // Lush Studio Hall Reverb Send
      const convolver = ctx.createConvolver();
      convolver.buffer = createReverbImpulse(ctx, 2.0, 2.5);
      const revHp = ctx.createBiquadFilter();
      revHp.type = 'highpass';
      revHp.frequency.value = 240;
      const revWet = ctx.createGain();
      revWet.gain.value = 0.34;
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 1.0;
      this.reverbSend.connect(revHp);
      revHp.connect(convolver);
      convolver.connect(revWet);
      revWet.connect(this.masterGain);

      // Warm Dotted-8th Tape Delay Send
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.36;
      const delayLp = ctx.createBiquadFilter();
      delayLp.type = 'lowpass';
      delayLp.frequency.value = 2300;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.32;
      const delayWet = ctx.createGain();
      delayWet.gain.value = 0.28;
      this.delaySend = ctx.createGain();
      this.delaySend.connect(delay);
      delay.connect(delayLp);
      delayLp.connect(delayFb);
      delayFb.connect(delay);
      delayLp.connect(delayWet);
      delayWet.connect(this.masterGain);

      this.noiseBuffer = createNoiseBuffer(ctx, 1.5);
      this.clipCurve = createWarmClipperCurve();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolume(vol01) {
    const clamped = Math.max(0, Math.min(1, Number(vol01) ?? 0.8));
    this.volume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.62 * clamped, this.ctx.currentTime, 0.04);
    }
  }

  setCustomOffset(sec) {
    this.customStartOffset = Math.max(0, Number(sec) || 0);
  }

  getCustomMeta() {
    return this.customMeta;
  }

  hasCustomTrack() {
    return Boolean(this.customBuffer && this.customMeta);
  }

  /**
   * Decodes a user-selected MP3 / WAV / M4A / OGG file in-browser for zero-latency playback & Reel mixing!
   */
  async loadCustomFile(file) {
    this.ensureContext();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
    this.customBuffer = decoded;
    this.customStartOffset = 0;
    this.customMeta = {
      name: file.name.replace(/\.[^/.]+$/, ''),
      fileName: file.name,
      duration: Math.round(decoded.duration * 10) / 10,
    };
    return this.customMeta;
  }

  clearCustomTrack() {
    if (this.activeTrackId === 'custom') {
      this.stop();
    }
    this.customBuffer = null;
    this.customMeta = null;
    this.customStartOffset = 0;
  }

  getAudioStream() {
    this.ensureContext();
    return this.destNode.stream;
  }

  // ---- Studio Instrument & Drum Synthesizers ----

  triggerKick(time, vel = 1, style = 'tropical') {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.clipCurve;

    const startFreq = style === 'cinematic' ? 98 : style === 'lofi' ? 125 : 158;
    const endFreq = style === 'cinematic' ? 35 : style === 'lofi' ? 46 : 44;
    const decay = style === 'cinematic' ? 0.55 : style === 'lofi' ? 0.24 : 0.28;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(endFreq * 0.85, time + decay);

    const level = (style === 'lofi' ? 0.42 : style === 'cinematic' ? 0.58 : 0.52) * vel;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(this.masterGain);
    if (style === 'cinematic') {
      gain.connect(this.reverbSend);
    }

    osc.start(time);
    osc.stop(time + decay + 0.03);

    // Subtle sidechain duck on pads/synths when kick hits!
    if (vel > 0.7 && style !== 'cinematic' && this.sidechainGain) {
      const duckAmt = style === 'house' || style === 'synthwave' ? 0.52 : 0.7;
      this.sidechainGain.gain.cancelScheduledValues(time);
      this.sidechainGain.gain.setValueAtTime(duckAmt, time);
      this.sidechainGain.gain.exponentialRampToValueAtTime(1.0, time + 0.22);
    }
  }

  triggerSnareClap(time, vel = 1, style = 'tropical') {
    const ctx = this.ctx;
    const isClap = style === 'tropical' || style === 'house';
    const hits = isClap ? [0, 0.012, 0.024] : [0];

    hits.forEach((offset, idx) => {
      const t = time + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = style === 'afro' ? 1850 : style === 'lofi' ? 1400 : 2100;
      filter.Q.value = style === 'afro' ? 2.4 : 1.1;

      const gain = ctx.createGain();
      const dur = style === 'synthwave' ? 0.28 : style === 'afro' ? 0.09 : 0.16;
      const amp = (idx === hits.length - 1 ? 0.22 : 0.12) * vel;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      if (style === 'synthwave' || style === 'cinematic') {
        gain.connect(this.reverbSend);
      }
      src.start(t);
      src.stop(t + dur + 0.02);
    });

    // Subtle tonal snare body for punch
    if (!isClap) {
      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(style === 'afro' ? 420 : 210, time);
      body.frequency.exponentialRampToValueAtTime(style === 'afro' ? 260 : 120, time + 0.07);
      bg.gain.setValueAtTime(0.16 * vel, time);
      bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
      body.connect(bg);
      bg.connect(this.masterGain);
      body.start(time);
      body.stop(time + 0.1);
    }
  }

  triggerHat(time, vel = 0.5, style = 'tropical') {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = style === 'afro' ? 5600 : style === 'lofi' ? 6200 : 8200;

    const gain = ctx.createGain();
    const open = vel > 0.82;
    const dur = open ? 0.14 : style === 'afro' ? 0.055 : 0.042;
    const level = (style === 'lofi' ? 0.07 : 0.095) * vel;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(time, Math.random() * 0.6);
    src.stop(time + dur + 0.015);
  }

  triggerBass(time, midi, dur, vel = 1, style = 'tropical') {
    const ctx = this.ctx;
    const freq = mtof(midi);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const grit = ctx.createOscillator();
    grit.type = style === 'synthwave' || style === 'house' ? 'sawtooth' : 'triangle';
    grit.frequency.setValueAtTime(freq * (style === 'synthwave' ? 1 : 2), time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'synthwave' ? 920 : style === 'house' ? 750 : 380, time);
    filter.frequency.exponentialRampToValueAtTime(style === 'synthwave' ? 240 : 180, time + dur);

    const gain = ctx.createGain();
    const peak = (style === 'cinematic' ? 0.28 : 0.26) * vel;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(peak * 0.55, time + dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const gritMix = ctx.createGain();
    gritMix.gain.value = style === 'synthwave' ? 0.45 : style === 'house' ? 0.35 : 0.18;

    sub.connect(gain);
    grit.connect(filter);
    filter.connect(gritMix);
    gritMix.connect(gain);
    gain.connect(this.sidechainGain);

    sub.start(time);
    grit.start(time);
    sub.stop(time + dur + 0.03);
    grit.stop(time + dur + 0.03);
  }

  triggerChordPad(time, midiNotes, barDur, style = 'tropical') {
    const ctx = this.ctx;
    const isRhodes = style === 'lofi';
    const isStrings = style === 'cinematic';
    const isPluckChord = style === 'afro';

    midiNotes.forEach((midi, i) => {
      const freq = mtof(midi);
      const t = isPluckChord ? time + i * 0.016 : time;
      const detunes = isStrings || style === 'synthwave' ? [-8, 0, 8] : [-4, 4];

      detunes.forEach((cents) => {
        const osc = ctx.createOscillator();
        osc.type = isStrings ? 'sawtooth' : isRhodes ? 'sine' : style === 'synthwave' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(cents, t);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        const cutoff = isStrings ? 1750 : isRhodes ? 1600 : style === 'synthwave' ? 1400 : 1200;
        filter.frequency.setValueAtTime(cutoff * 0.55, t);
        filter.frequency.linearRampToValueAtTime(cutoff, t + (isPluckChord ? 0.05 : barDur * 0.35));
        filter.frequency.exponentialRampToValueAtTime(cutoff * 0.45, t + barDur);

        const gain = ctx.createGain();
        const voiceLevel = (isStrings ? 0.042 : isRhodes ? 0.068 : 0.05) / Math.max(1, detunes.length * 0.65);
        const attack = isPluckChord ? 0.015 : isRhodes ? 0.025 : isStrings ? 0.45 : 0.18;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(voiceLevel, t + attack);
        gain.gain.exponentialRampToValueAtTime(voiceLevel * 0.55, t + barDur * 0.72);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + barDur * 1.04);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sidechainGain);
        gain.connect(this.reverbSend);

        osc.start(t);
        osc.stop(t + barDur * 1.08);
      });

      // Warm electric Rhodes bell tine overtone
      if (isRhodes) {
        const tine = ctx.createOscillator();
        const tg = ctx.createGain();
        tine.type = 'sine';
        tine.frequency.setValueAtTime(freq * 3, t);
        tg.gain.setValueAtTime(0.0001, t);
        tg.gain.linearRampToValueAtTime(0.022, t + 0.008);
        tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        tine.connect(tg);
        tg.connect(this.sidechainGain);
        tg.connect(this.reverbSend);
        tine.start(t);
        tine.stop(t + 0.35);
      }
    });
  }

  triggerMelodyNote(time, midi, stepDur, style = 'tropical') {
    const ctx = this.ctx;
    const freq = mtof(midi);

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (style === 'tropical' || style === 'afro') {
      // Woody tropical marimba / kalimba pluck
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, time);
      filter.frequency.exponentialRampToValueAtTime(750, time + 0.24);
      const dur = 0.34;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.14, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      const o2g = ctx.createGain();
      o2g.gain.value = 0.25;
      osc.connect(filter);
      osc2.connect(o2g);
      o2g.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.delaySend);
      gain.connect(this.reverbSend);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + dur + 0.03);
      osc2.stop(time + dur + 0.03);
    } else if (style === 'synthwave' || style === 'house') {
      // Punchy analog arpeggio / lead synth
      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq, time);
      osc2.detune.setValueAtTime(6, time);
      filter.type = 'lowpass';
      filter.Q.value = 2.5;
      filter.frequency.setValueAtTime(3600, time);
      filter.frequency.exponentialRampToValueAtTime(680, time + stepDur * 1.4);
      const dur = Math.max(0.18, stepDur * 1.5);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(style === 'house' ? 0.1 : 0.085, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      const o2g = ctx.createGain();
      o2g.gain.value = 0.4;
      osc.connect(filter);
      osc2.connect(o2g);
      o2g.connect(filter);
      filter.connect(gain);
      gain.connect(this.sidechainGain);
      gain.connect(this.delaySend);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + dur + 0.03);
      osc2.stop(time + dur + 0.03);
    } else {
      // Dreamy cinema piano / lo-fi bell lead
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'cinematic' ? 2800 : 1850, time);
      filter.frequency.exponentialRampToValueAtTime(620, time + 0.65);
      const dur = style === 'cinematic' ? 0.72 : 0.52;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(style === 'cinematic' ? 0.115 : 0.09, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      const o2g = ctx.createGain();
      o2g.gain.value = 0.18;
      osc.connect(filter);
      osc2.connect(o2g);
      o2g.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbSend);
      gain.connect(this.delaySend);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + dur + 0.04);
      osc2.stop(time + dur + 0.04);
    }
  }

  scheduleStep(pattern, stepIdx, time, stepDur) {
    const bar = Math.floor(stepIdx / 16) % pattern.chords.length;
    const step = stepIdx % 16;
    const barDur = stepDur * 16;
    const style = pattern.style;

    // 1. Chord pad on bar downbeat (and offbeat strum on afro/tropical)
    if (step === 0) {
      this.triggerChordPad(time, pattern.chords[bar], barDur, style);
    } else if (style === 'afro' && step === 6) {
      this.triggerChordPad(time, pattern.chords[bar], stepDur * 6, style);
    }

    // 2. Drums
    const k = pattern.kick[step];
    if (k > 0) this.triggerKick(time, k, style);

    const c = pattern.clap[step];
    if (c > 0) this.triggerSnareClap(time, c, style);

    const h = pattern.hat[step];
    if (h > 0) this.triggerHat(time, h, style);

    // 3. Bassline
    const b = pattern.bassPattern[step];
    if (b > 0) {
      const bassMidi = pattern.bass[bar] + (step === 14 ? 7 : 0);
      const bassDur = style === 'cinematic' ? stepDur * 7.5 : stepDur * 2.2;
      this.triggerBass(time, bassMidi, bassDur, b, style);
    }

    // 4. Melody / Pluck / Arp
    const melRow = pattern.melody[bar];
    const melNote = melRow ? melRow[step] : null;
    if (melNote != null) {
      this.triggerMelodyNote(time, melNote, stepDur, style);
    }
  }

  start(trackId = 'horizon') {
    this.stop();
    if (!trackId || trackId === 'none') return;

    try {
      this.ensureContext();
      this.isPlaying = true;
      this.activeTrackId = trackId;

      // Custom Uploaded MP3 / WAV / M4A Playback
      if (trackId === 'custom') {
        if (!this.customBuffer) {
          this.isPlaying = false;
          this.activeTrackId = null;
          return;
        }
        const ctx = this.ctx;
        const src = ctx.createBufferSource();
        src.buffer = this.customBuffer;
        src.loop = true;

        const safeOffset =
          this.customBuffer.duration > 1 ? this.customStartOffset % this.customBuffer.duration : 0;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.35);

        src.connect(gain);
        gain.connect(this.masterGain);
        src.start(ctx.currentTime, safeOffset);

        this.customSource = src;
        this.customGain = gain;
        return;
      }

      // Studio Sequenced Multi-Track Engine (16th-note lookahead scheduler)
      const pattern = TRACK_PATTERNS[trackId] || TRACK_PATTERNS.horizon;
      const stepDur = 60 / pattern.bpm / 4; // 16th-note duration in seconds
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.04;

      const scheduleAhead = 0.14;
      const tick = () => {
        if (!this.isPlaying || !this.ctx) return;
        while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
          const isOdd = this.stepIndex % 2 === 1;
          const swingOffset = isOdd ? stepDur * (pattern.swing || 0) : 0;
          this.scheduleStep(pattern, this.stepIndex, this.nextNoteTime + swingOffset, stepDur);
          this.nextNoteTime += stepDur;
          this.stepIndex = (this.stepIndex + 1) % (pattern.chords.length * 16);
        }
      };

      tick();
      this.schedulerId = setInterval(tick, 28);
    } catch {
      // Ignore autoplay blocks gracefully
    }
  }

  stop() {
    this.isPlaying = false;
    this.activeTrackId = null;
    if (this.schedulerId) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.customSource) {
      try {
        if (this.customGain && this.ctx) {
          this.customGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.customGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
        }
        this.customSource.stop(this.ctx ? this.ctx.currentTime + 0.08 : 0);
      } catch {
        // already stopped
      }
      this.customSource = null;
      this.customGain = null;
    }
  }
}

export const travelAudio = new TravelAudioEngine();
