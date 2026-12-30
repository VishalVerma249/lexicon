import { BiomeId, Discipline, WpmTier } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneGain: GainNode | null = null;
  private unlocked = false;
  private masterVol = 0.72;
  private musicVol = 0.42;
  private currentBiome: BiomeId = 'valdoria';
  private combatTimer = 0;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 18000;
      this.filter.Q.value = 0.8;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol * 0.25;

      this.sfxGain.connect(this.filter);
      this.musicGain.connect(this.filter);
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Build white noise buffer once
      const sr = this.ctx.sampleRate;
      const len = sr * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.startAmbientDrone();
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public setVolumes(master: number, music: number): void {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.musicVol = Math.max(0, Math.min(1, music));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.05);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVol * 0.28, this.ctx.currentTime, 0.08);
    }
  }

  public setSlowMo(active: boolean): void {
    if (!this.filter || !this.ctx) return;
    this.filter.frequency.setTargetAtTime(
      active ? 1150 : 18000,
      this.ctx.currentTime,
      0.08
    );
  }

  public setBiome(biome: BiomeId): void {
    if (this.currentBiome === biome) return;
    this.currentBiome = biome;
    this.startAmbientDrone();
  }

  public pulseCombat(): void {
    this.combatTimer = 1;
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.musicGain) return;
    for (const o of this.droneOscs) {
      try { o.stop(); } catch {}
    }
    this.droneOscs = [];

    const chords: Record<BiomeId, number[]> = {
      valdoria: [110, 164.81, 220],     // A2 E3 A3 warm heroic fifth
      grove: [98, 146.83, 233.08],      // G2 D3 Bb3 mystical
      citadel: [73.42, 110, 155.56],    // D2 A2 Eb3 tense volcanic
    };

    const g = this.ctx.createGain();
    g.gain.value = 0.0;
    g.gain.setTargetAtTime(0.32, this.ctx.currentTime, 1.2);
    g.connect(this.musicGain);
    this.droneGain = g;

    const freqs = chords[this.currentBiome];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1) * 4;
      const og = this.ctx.createGain();
      og.gain.value = idx === 0 ? 0.5 : 0.25;
      osc.connect(og);
      og.connect(g);
      osc.start();
      this.droneOscs.push(osc);
    });
  }

  public tick(dt: number): void {
    if (!this.droneGain || !this.ctx) return;
    this.combatTimer = Math.max(0, this.combatTimer - dt * 0.25);
    const target = 0.26 + this.combatTimer * 0.14;
    this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }

  public playKeyClick(isValidPrefix: boolean, flow: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = isValidPrefix ? 540 + Math.min(flow, 6) * 45 : 320;
    osc.frequency.setValueAtTime(base + (Math.random() - 0.5) * 40, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.035);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playCommandConfirm(discipline: Discipline, tier: WpmTier): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const tierPitch = tier === 'legendary' ? 1.38 : tier === 'mastered' ? 1.2 : tier === 'swift' ? 1.08 : 1.0;
    const baseFreqs: Record<Discipline, number> = {
      move: 392,
      sword: 523.25,
      martial: 330,
      magic: 587.33,
      gun: 440,
      utility: 659.25,
    };
    const f = baseFreqs[discipline] * tierPitch;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = tier === 'legendary' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.5, now + 0.09);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playFizzle(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playSwordSlash(heavy = false): void {
    this.pulseCombat();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 1400 : 2200, now);
    bp.frequency.exponentialRampToValueAtTime(heavy ? 320 : 520, now + (heavy ? 0.24 : 0.15));
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.34 : 0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.28 : 0.18));
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.3);

    // Metallic sheen
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 1100 : 1600, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    og.gain.setValueAtTime(0.08, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSwordDraw(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(2480, now + 0.18);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playParry(): void {
    this.pulseCombat();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [1318.5, 1975.5, 2637].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.015);
      g.gain.setValueAtTime(0.14 / (i + 1), now + i * 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.015);
      osc.stop(now + 0.58);
    });
  }

  public playImpact(heavy = false): void {
    this.pulseCombat();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 150 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.22 : 0.13));
    g.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.25 : 0.14));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playGunshot(heavy = false): void {
    this.pulseCombat();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 2400 : 3800, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + (heavy ? 0.28 : 0.16));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.48 : 0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.32 : 0.19));
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.34);

    // Punchy low kick
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    og.gain.setValueAtTime(0.32, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.09, 0.19].forEach((offset, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(680 + i * 240, now + offset);
      osc.frequency.exponentialRampToValueAtTime(360, now + offset + 0.04);
      g.gain.setValueAtTime(0.08, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  public playSpell(kind: 'fire' | 'ice' | 'lightning' | 'heal' | 'arcane'): void {
    this.pulseCombat();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    if (kind === 'fire') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.46);
    } else if (kind === 'ice') {
      [1480, 1975, 2489, 2960].forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + i * 0.03 + 0.18);
        g.gain.setValueAtTime(0.09, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.22);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.24);
      });
    } else if (kind === 'lightning') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400, now);
      hp.frequency.exponentialRampToValueAtTime(280, now + 0.36);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.45);
    } else if (kind === 'heal') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.11, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.45);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.48);
      });
    } else {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playComboFanfare(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.12, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.38);
    });
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playEnemyHit(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.19);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playWoodBreak(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(800, now);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playLevelUp(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.065);
      g.gain.setValueAtTime(0.14, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.6);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.62);
    });
  }

  public dispose(): void {
    for (const o of this.droneOscs) {
      try { o.stop(); } catch {}
    }
    try { this.ctx?.close(); } catch {}
  }
}
