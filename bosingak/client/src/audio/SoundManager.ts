/**
 * Web Audio API로 소리를 합성한다.
 * 밤바람 환경음과 보신각 종소리를 생성하고 자동 재생 제한, 음소거, 음량을 처리한다.
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windStopTimer: ReturnType<typeof setTimeout> | null = null;
  private isWindPlaying = false;
  private weatherSource: AudioBufferSourceNode | null = null;
  private weatherGain: GainNode | null = null;
  private weatherType: string | null = null;
  private isMuted = false;
  private masterVolume = 0.7;

  /**
   * 사용자 입력 이후 안전하게 AudioContext를 초기화한다.
   */
  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxClass) {
        console.warn("[SoundManager] Web Audio API is not supported in this browser.");
        return null;
      }
      this.ctx = new AudioCtxClass();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch((err) => {
        console.warn("[SoundManager] Context resume failed:", err);
      });
    }

    return this.ctx;
  }

  /**
   * 전체 음량을 0.0~1.0 범위로 설정한다.
   */
  public setVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * 음소거 상태를 전환한다.
   */
  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * 절차적으로 생성한 밤바람 환경음을 재생한다.
   */
  public startWind() {
    const ctx = this.ensureContext();
    if (!ctx || this.isWindPlaying) return;
    if (this.windStopTimer) {
      clearTimeout(this.windStopTimer);
      this.windStopTimer = null;
    }

    try {
      // 불규칙한 돌풍이 섞인 12초 핑크 노이즈 버퍼
      const duration = 12;
      const bufferSize = ctx.sampleRate * duration;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      const gustPoints = Array.from({ length: 25 }, () => 0.12 + Math.random() * 0.88);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

      // 일정한 기계음처럼 들리지 않도록 노이즈에 천천히 변하는 돌풍 세기를 입힌다.
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const segment = i / (ctx.sampleRate * 0.5);
        const point = Math.min(gustPoints.length - 2, Math.floor(segment));
        const blend = (1 - Math.cos((segment - point) * Math.PI)) * 0.5;
        const gust = gustPoints[point] + (gustPoints[point + 1] - gustPoints[point]) * blend;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08 * gust;
        b6 = white * 0.115926;
      }

      this.windSource = ctx.createBufferSource();
      this.windSource.buffer = noiseBuffer;
      this.windSource.loop = true;

      // 에어컨처럼 일정한 고음과 저주파 웅웅거림을 줄이고 바람의 숨결만 남긴다.
      const highPass = ctx.createBiquadFilter();
      highPass.type = "highpass";
      highPass.frequency.setValueAtTime(95, ctx.currentTime);
      const lowPass = ctx.createBiquadFilter();
      lowPass.type = "lowpass";
      lowPass.frequency.setValueAtTime(850, ctx.currentTime);

      this.windGain = ctx.createGain();
      this.windGain.gain.setValueAtTime(0.001, ctx.currentTime);
      this.windGain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 2.5);

      this.windSource.connect(highPass);
      highPass.connect(lowPass);
      lowPass.connect(this.windGain);
      if (this.masterGain) {
        this.windGain.connect(this.masterGain);
      }

      this.windSource.start();
      this.isWindPlaying = true;
    } catch (err) {
      console.error("[SoundManager] Error playing wind ambient:", err);
    }
  }

  /**
   * 밤바람 환경음 재생을 중지한다.
   */
  public stopWind() {
    if (!this.isWindPlaying || !this.windSource) return;
    try {
      const source = this.windSource;
      const gain = this.windGain;
      this.isWindPlaying = false;
      this.windSource = null;
      this.windGain = null;
      if (this.ctx && gain) {
        gain.gain.cancelScheduledValues(this.ctx.currentTime);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
      }
      this.windStopTimer = setTimeout(() => {
        try { source.stop(); } catch { /* already stopped */ }
        source.disconnect();
        gain?.disconnect();
        this.windStopTimer = null;
      }, 120);
    } catch (err) {
      console.error(err);
      this.isWindPlaying = false;
    }
  }

  /** 공유 날씨가 바뀌면 절차적으로 생성한 강수 환경음을 교체한다. */
  public setWeatherAmbient(weather: "CLEAR" | "CLOUDY" | "RAIN" | "SNOW") {
    if (this.weatherType === weather) return;
    this.weatherSource?.stop();
    this.weatherSource?.disconnect();
    this.weatherGain?.disconnect();
    this.weatherSource = null;
    this.weatherGain = null;
    this.weatherType = weather;
    if (weather !== "RAIN" && weather !== "SNOW") return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = weather === "RAIN" ? "lowpass" : "highpass";
    filter.frequency.value = weather === "RAIN" ? 1400 : 3600;
    const gain = ctx.createGain();
    gain.gain.value = weather === "RAIN" ? 0.075 : 0.018;
    source.connect(filter);
    filter.connect(gain);
    if (this.masterGain) gain.connect(this.masterGain);
    source.start();
    this.weatherSource = source;
    this.weatherGain = gain;
  }

  /**
   * 맥놀이가 들리는 전통 보신각 범종 소리를 재생한다.
   */
  public ringBell() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 한국 범종의 깊은 울림을 표현하는 배음 주파수
    // 기본 주파수 64Hz와 65.5Hz(맥놀이 간격 1.5Hz), 배음
    const partials = [
      { freq: 64.0, gain: 0.6, decay: 9.0 },
      { freq: 65.5, gain: 0.55, decay: 8.5 }, // 인접한 배음이 어우러져 웅웅거리는 맥놀이를 만든다.
      { freq: 148.0, gain: 0.4, decay: 6.5 },
      { freq: 228.0, gain: 0.35, decay: 5.0 },
      { freq: 382.0, gain: 0.25, decay: 4.0 },
      { freq: 610.0, gain: 0.15, decay: 2.5 },
      { freq: 1120.0, gain: 0.08, decay: 1.2 },
    ];

    const bellBus = ctx.createGain();
    bellBus.gain.setValueAtTime(1.25, now);
    if (this.masterGain) {
      bellBus.connect(this.masterGain);
    }

    // 타격 순간의 충격음(나무 당목 소리)
    const malletOsc = ctx.createOscillator();
    const malletGain = ctx.createGain();
    malletOsc.type = "sine";
    malletOsc.frequency.setValueAtTime(110, now);
    malletOsc.frequency.exponentialRampToValueAtTime(40, now + 0.12);

    malletGain.gain.setValueAtTime(0.9, now);
    malletGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    malletOsc.connect(malletGain);
    malletGain.connect(bellBus);
    malletOsc.start(now);
    malletOsc.stop(now + 0.2);

    // 공명하는 부분음
    partials.forEach(({ freq, gain, decay }) => {
      const osc = ctx.createOscillator();
      const partGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      partGain.gain.setValueAtTime(0.0001, now);
      // 빠른 어택
      partGain.gain.exponentialRampToValueAtTime(Math.min(gain * 1.8, 0.95), now + 0.02);
      // 긴 잔향 감쇠
      partGain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(partGain);
      const delay = ctx.createDelay(2);
      const echoGain = ctx.createGain();
      const tone = ctx.createBiquadFilter();
      delay.delayTime.setValueAtTime(0.34, now);
      echoGain.gain.setValueAtTime(0.22, now);
      tone.type = "lowpass";
      tone.frequency.setValueAtTime(1700, now);
      partGain.connect(bellBus);
      partGain.connect(delay);
      delay.connect(tone);
      tone.connect(echoGain);
      echoGain.connect(bellBus);

      osc.start(now);
      osc.stop(now + decay + 0.1);
    });
  }

  /**
   * 줄 흔들기와 타이밍 판정에 맞는 짧은 효과음을 재생한다. (DAY 11)
   */
  public playSwingFeedback(quality: "PERFECT" | "GOOD" | "MISS") {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (quality === "PERFECT") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now); // 도(C5)
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12); // 솔(G5)
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else if (quality === "GOOD") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.1);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    }

    osc.connect(gain);
    if (this.masterGain) {
      gain.connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * 기도를 시작할 때 차분한 목탁 소리를 재생한다. (DAY 13)
   */
  public playPrayerChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(392.0, now); // 솔(G4)
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

    osc.connect(gain);
    if (this.masterGain) {
      gain.connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + 1.25);
  }

  /** 촛불을 들 때 짧고 따뜻한 종소리를 재생한다. */
  public playCandlePickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [659.25, 987.77].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + index * 0.09;
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.1, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      if (this.masterGain) gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }
}

export const soundManager = new SoundManager();
