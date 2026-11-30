type Waveform = OscillatorType;

class SoundManager {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private volume = 0.58;
  private muted = false;
  private readonly activeVoices = new Set<OscillatorNode>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly maxVoices = 18;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.context) {
      const AudioContextCtor = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return null;
      this.context = new AudioContextCtor();
      this.output = this.context.createGain();
      this.output.gain.value = this.muted ? 0 : this.volume;
      this.output.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    return this.context;
  }

  private updateOutput(): void {
    if (!this.context || !this.output) return;
    this.output.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, 0.025);
  }

  private allowed(key: string, interval: number): boolean {
    const context = this.ensureContext();
    if (!context || this.muted || this.volume <= 0) return false;
    const now = context.currentTime;
    const previous = this.lastPlayed.get(key) ?? -Infinity;
    if (now - previous < interval) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private tone(
    frequency: number,
    endFrequency: number,
    duration: number,
    level: number,
    waveform: Waveform = 'triangle',
    delay = 0
  ): void {
    const context = this.context;
    const output = this.output;
    if (!context || !output) return;

    while (this.activeVoices.size >= this.maxVoices) {
      const oldest = this.activeVoices.values().next().value as OscillatorNode | undefined;
      if (!oldest) break;
      try {
        oldest.stop(context.currentTime);
      } catch {
        this.activeVoices.delete(oldest);
      }
    }

    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + Math.min(0.012, duration * 0.2));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(output);
    this.activeVoices.add(oscillator);
    oscillator.onended = () => {
      this.activeVoices.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.015);
  }

  private sequence(notes: number[], spacing: number, duration: number, level: number, waveform: Waveform = 'triangle'): void {
    notes.forEach((note, index) => this.tone(note, note * 0.995, duration, level, waveform, index * spacing));
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    this.updateOutput();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateOutput();
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public playClick(): void {
    if (!this.allowed('ui-click', 0.035)) return;
    this.tone(760, 520, 0.045, 0.11, 'sine');
  }

  public playShoot(type = 'physical'): void {
    const profiles: Record<string, { start: number; end: number; duration: number; level: number; wave: Waveform }> = {
      physical: { start: 540, end: 210, duration: 0.075, level: 0.12, wave: 'triangle' },
      explosive: { start: 145, end: 48, duration: 0.16, level: 0.2, wave: 'triangle' },
      energy: { start: 980, end: 310, duration: 0.09, level: 0.1, wave: 'sawtooth' },
      laser: { start: 1150, end: 420, duration: 0.11, level: 0.085, wave: 'sawtooth' },
      magic: { start: 690, end: 350, duration: 0.12, level: 0.105, wave: 'sine' },
      ice: { start: 1500, end: 740, duration: 0.1, level: 0.095, wave: 'sine' },
      fire: { start: 230, end: 72, duration: 0.12, level: 0.13, wave: 'sawtooth' },
    };
    const profile = profiles[type] ?? profiles.physical;
    if (!this.allowed(`shot:${type}`, 0.045)) return;
    this.tone(profile.start, profile.end, profile.duration, profile.level, profile.wave);
    if (type === 'energy' || type === 'laser') {
      this.tone(profile.start * 0.5, profile.end * 0.7, profile.duration * 0.8, profile.level * 0.35, 'sine');
    }
  }

  public playPop(): void {
    if (!this.allowed('enemy-pop', 0.035)) return;
    const pitch = 430 + Math.random() * 150;
    this.tone(pitch, pitch * 1.55, 0.055, 0.075, 'sine');
  }

  public playExplosion(): void {
    if (!this.allowed('explosion', 0.11)) return;
    this.tone(105, 28, 0.38, 0.24, 'triangle');
    this.tone(58, 34, 0.27, 0.12, 'sine', 0.018);
  }

  public playCoin(): void {
    if (!this.allowed('coin', 0.08)) return;
    this.sequence([988, 1319], 0.065, 0.13, 0.11, 'sine');
  }

  public playUpgrade(): void {
    if (!this.allowed('upgrade', 0.08)) return;
    this.sequence([523, 659, 784, 1047], 0.052, 0.13, 0.105);
  }

  public playAbility(): void {
    if (!this.allowed('ability', 0.12)) return;
    this.tone(180, 720, 0.34, 0.16, 'sawtooth');
    this.tone(360, 920, 0.26, 0.07, 'sine', 0.035);
  }

  public playBossSpawn(): void {
    if (!this.allowed('boss-spawn', 0.5)) return;
    this.tone(82, 48, 0.95, 0.24, 'sawtooth');
    this.tone(41, 28, 1.1, 0.2, 'sine', 0.06);
    this.tone(164, 82, 0.65, 0.07, 'triangle', 0.18);
  }

  public playImmunityClink(): void {
    if (!this.allowed('immunity', 0.06)) return;
    this.tone(1780, 1240, 0.085, 0.12, 'triangle');
  }

  public playVictory(): void {
    if (!this.allowed('victory', 1)) return;
    this.sequence([440, 554, 659, 880], 0.13, 0.34, 0.14);
    this.tone(440, 440, 0.72, 0.065, 'sine', 0.43);
  }

  public playDefeat(): void {
    if (!this.allowed('defeat', 1)) return;
    this.sequence([440, 415, 392, 349], 0.19, 0.27, 0.11, 'triangle');
    this.tone(174, 82, 0.72, 0.09, 'sine', 0.58);
  }
}

export const sound = new SoundManager();
