// Hybrid Gospel Audio Engine: plays real imported audio files (MP3, WAV, etc.)
// and falls back to warm gospel synthesizer chords if no audio file is provided.

class GospelAudioEngine {
  private audioElement: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private timerId: number | null = null;
  private currentStep: number = 0;
  private currentUrl: string | null = null;
  private onEndedHandler: (() => void) | null = null;

  // Gospel chords (MIDI notes) for uplifting worship progression: Cmaj9 -> Em7 -> Fmaj9 -> Gsus4 -> G -> Am9 -> Fadd9 -> G
  private chordProgressions: number[][] = [
    [48, 55, 60, 64, 71, 74], // Cmaj9
    [52, 59, 64, 67, 71, 74], // Em7
    [53, 60, 65, 69, 72, 76], // Fmaj9
    [55, 62, 65, 67, 72, 77], // Gsus4
    [57, 64, 67, 71, 72, 76], // Am9
    [53, 57, 60, 65, 69, 72], // Fmaj7
    [55, 59, 62, 67, 71, 74], // G
    [48, 60, 64, 67, 72, 76], // C
  ];

  constructor() {
    if (typeof window !== 'undefined') {
      this.audioElement = new Audio();
      this.audioElement.addEventListener('ended', () => {
        this.isPlaying = false;
        if (this.onEndedHandler) this.onEndedHandler();
      });
    }
  }

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playChord(chord: number[], durationSec: number = 2.5) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Master filter for warm gospel warmth
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.4);
    filter.frequency.exponentialRampToValueAtTime(750, now + durationSec);

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.09, now + 0.25);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    filter.connect(masterGain);
    masterGain.connect(this.ctx.destination);

    // Warm multi-oscillator voices
    chord.forEach((note, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(note) + (Math.random() - 0.5) * 1.5, now);

      oscGain.gain.setValueAtTime(0.2, now);
      oscGain.gain.exponentialRampToValueAtTime(0.01, now + durationSec);

      osc.connect(oscGain);
      oscGain.connect(filter);

      osc.start(now);
      osc.stop(now + durationSec + 0.1);
    });
  }

  public setTrackSource(url?: string, onEnded?: () => void) {
    this.currentUrl = url || null;
    this.onEndedHandler = onEnded || null;

    if (this.audioElement) {
      if (this.isPlaying) {
        this.audioElement.pause();
      }
      if (url) {
        this.audioElement.src = url;
        this.audioElement.load();
      } else {
        this.audioElement.removeAttribute('src');
      }
    }
  }

  public start(audioUrl?: string, onEnded?: () => void) {
    if (audioUrl !== undefined) {
      this.setTrackSource(audioUrl, onEnded);
    }

    this.isPlaying = true;

    // If an audio file or stream URL is available, play it directly
    if (this.currentUrl && this.audioElement) {
      this.stopSynth();
      this.audioElement.play().catch((err) => {
        console.warn('[AudioEngine] Real audio playback prevented, falling back to synth:', err);
        this.startSynth();
      });
      return;
    }

    // Otherwise, play the worship synthesizer chords
    this.startSynth();
  }

  private startSynth() {
    this.initContext();
    if (this.timerId !== null) return;
    this.currentStep = 0;

    const tick = () => {
      if (!this.isPlaying) return;
      const chord = this.chordProgressions[this.currentStep % this.chordProgressions.length];
      this.playChord(chord, 2.4);
      this.currentStep++;
      this.timerId = window.setTimeout(tick, 2200);
    };

    tick();
  }

  private stopSynth() {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public stop() {
    this.isPlaying = false;
    if (this.audioElement) {
      try {
        this.audioElement.pause();
      } catch {}
    }
    this.stopSynth();
  }

  public getPlayingState(): boolean {
    return this.isPlaying;
  }

  public getAudioElement(): HTMLAudioElement | null {
    return this.audioElement;
  }
}

export const audioEngine = new GospelAudioEngine();
