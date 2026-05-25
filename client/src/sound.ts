/**
 * Procedural sound manager using Web Audio API.
 *
 * Generates engine rumble, wind, explosion, catch chime, etc. directly
 * — no external audio files required. External assets can be added
 * later via `loadSample()` if higher fidelity is wanted.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;

  /** Must be called from a user gesture (click, keydown) for autoplay rules. */
  init(): void {
    if (this.ctx) return;
    type AnyWindow = Window & { webkitAudioContext?: typeof AudioContext };
    const AudioCtor =
      window.AudioContext ?? (window as AnyWindow).webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.bootContinuousLayers();
  }

  setMasterVolume(v: number): void {
    if (this.master) this.master.gain.value = Math.max(0, Math.min(1, v));
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** Engine rumble intensity 0..1 */
  setEngineIntensity(i: number): void {
    if (!this.engineGain || !this.ctx) return;
    const target = Math.max(0, Math.min(1, i)) * 0.45;
    this.engineGain.gain.linearRampToValueAtTime(
      target,
      this.ctx.currentTime + 0.08,
    );
  }

  /** Wind intensity 0..1 */
  setWindIntensity(i: number): void {
    if (!this.windGain || !this.ctx) return;
    const target = Math.max(0, Math.min(1, i)) * 0.25;
    this.windGain.gain.linearRampToValueAtTime(
      target,
      this.ctx.currentTime + 0.2,
    );
  }

  /** Big explosion: low rumble + crackle */
  playExplosion(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;

    // Low boom
    const boomSrc = this.makeWhiteNoise(1.6);
    const boomFilter = this.ctx.createBiquadFilter();
    boomFilter.type = "lowpass";
    boomFilter.frequency.setValueAtTime(120, t);
    boomFilter.frequency.exponentialRampToValueAtTime(40, t + 1.4);
    boomFilter.Q.value = 2;
    const boomGain = this.ctx.createGain();
    boomGain.gain.setValueAtTime(0.9, t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    boomSrc.connect(boomFilter).connect(boomGain).connect(this.master);

    // Crackle
    const crackSrc = this.makeWhiteNoise(0.5);
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = "highpass";
    crackFilter.frequency.value = 2000;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.6, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    crackSrc.connect(crackFilter).connect(crackGain).connect(this.master);
  }

  /** Catch success: brief metallic chime (different pitch if perfect) */
  playCatch(perfect: boolean): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const notes = perfect ? [880, 1320, 1760] : [440, 660];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const gain = this.ctx!.createGain();
      const start = t + i * 0.04;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.35, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.7);
      osc.connect(gain).connect(this.master!);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  /** Short tick (UI feedback) */
  playTick(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /** Liftoff rumble swell */
  playLiftoff(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const src = this.makeBrownNoise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(60, t);
    filter.frequency.linearRampToValueAtTime(220, t + 1.0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.55, t + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 2.1);
  }

  /** Sonic boom (booster returning) */
  playSonicBoom(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const src = this.makeWhiteNoise(0.35);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.75, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(filter).connect(gain).connect(this.master);
  }

  // ─── Internal: continuous loops ──────────────────────────────
  private bootContinuousLayers(): void {
    if (!this.ctx || !this.master) return;

    // Engine: brown noise + low-pass (always playing, gain controls audibility)
    {
      const src = this.makeBrownNoise();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 200;
      filter.Q.value = 0.8;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      this.engineGain = gain;
    }

    // Wind: white noise + bandpass
    {
      const src = this.makeWhiteNoise(60);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 600;
      filter.Q.value = 0.5;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      this.windGain = gain;
    }
  }

  private makeBrownNoise(): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    return src;
  }

  private makeWhiteNoise(durationSec: number): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return src;
  }
}
