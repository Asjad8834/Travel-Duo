/**
 * Royalty-free Web Audio API cinematic travel soundtrack engine.
 * Works live during playback AND pipes directly into MediaRecorder for Reels!
 */
export const AUDIO_TRACKS = [
  { id: 'none', name: 'Silent', desc: 'No background music' },
  { id: 'horizon', name: 'Golden Horizon', desc: 'Warm cinematic travel pads' },
  { id: 'wanderlust', name: 'Wanderlust Lo-Fi', desc: 'Dreamy Rhodes & gentle pulse' },
  { id: 'pulse', name: 'Aero Pulse', desc: 'Upbeat rhythmic adventure synth' },
];

const CHORD_SETS = {
  horizon: [
    [220.0, 277.18, 329.63, 440.0], // A maj7 feel
    [174.61, 220.0, 261.63, 349.23], // F maj7
    [196.0, 246.94, 293.66, 392.0], // G6
    [164.81, 246.94, 329.63, 392.0], // Em7
  ],
  wanderlust: [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
  ],
  pulse: [
    [293.66, 349.23, 440.0, 523.25], // Dm7
    [233.08, 293.66, 349.23, 440.0], // Bbmaj7
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 440.0], // Am
  ],
};

class TravelAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.destNode = null;
    this.intervalId = null;
    this.step = 0;
    this.isPlaying = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.destNode = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.destNode);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  getAudioStream() {
    this.ensureContext();
    return this.destNode.stream;
  }

  start(trackId = 'horizon') {
    this.stop();
    if (!trackId || trackId === 'none') return;
    try {
      this.ensureContext();
      this.isPlaying = true;
      this.step = 0;
      const chords = CHORD_SETS[trackId] || CHORD_SETS.horizon;
      const tempoMs = trackId === 'pulse' ? 1400 : 2100;

      const triggerChord = () => {
        if (!this.isPlaying || !this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = chords[this.step % chords.length];
        this.step++;

        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const filter = this.ctx.createBiquadFilter();

          osc.type = trackId === 'pulse' ? (idx === 0 ? 'triangle' : 'sine') : 'sine';
          osc.frequency.setValueAtTime(freq, now);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(trackId === 'pulse' ? 1400 : 950, now);

          const dur = tempoMs / 1000;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.16 / notes.length, now + 0.25);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.15);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.masterGain);

          osc.start(now);
          osc.stop(now + dur * 1.2);
        });

        // Subtle shimmer arpeggio note
        const arp = this.ctx.createOscillator();
        const arpGain = this.ctx.createGain();
        arp.type = 'triangle';
        arp.frequency.setValueAtTime(notes[notes.length - 1] * 2, now + 0.35);
        arpGain.gain.setValueAtTime(0.0001, now + 0.35);
        arpGain.gain.exponentialRampToValueAtTime(0.045, now + 0.45);
        arpGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        arp.connect(arpGain);
        arpGain.connect(this.masterGain);
        arp.start(now + 0.35);
        arp.stop(now + 1.15);
      };

      triggerChord();
      this.intervalId = setInterval(triggerChord, tempoMs);
    } catch {
      // Ignore autoplay blocks gracefully
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const travelAudio = new TravelAudioEngine();
