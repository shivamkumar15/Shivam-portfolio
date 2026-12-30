/**
 * Lightweight procedural Web Audio synthesizer for crisp tactile paper tearing sounds.
 * No external audio files required; gracefully no-ops when muted or unavailable.
 */
class PaperAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed = 0;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.4);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Pink-ish noise with crisp crackle impulses sounds remarkably like ripping rag paper
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        const crackle = Math.random() > 0.975 ? (Math.random() * 2 - 1) * 0.9 : 0;
        data[i] = (b0 + b1 + b2 + white * 0.35 + crackle) * 0.55;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public playTear(intensity = 1): void {
    const nowMs = performance.now();
    if (nowMs - this.lastPlayed < 48) return;
    this.lastPlayed = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const clamped = Math.max(0.25, Math.min(2, intensity));
    filter.frequency.value = 1600 + Math.random() * 1400 + clamped * 400;
    filter.Q.value = 1.4 + Math.random() * 1.1;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const peak = Math.min(0.22, 0.06 + clamped * 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + clamped * 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    const offset = Math.random() * 0.25;
    src.start(now, offset, 0.14);
  }

  public playBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.playTear(1.6 - i * 0.2), i * 85);
    }
  }
}

export const paperAudio = new PaperAudioEngine();
