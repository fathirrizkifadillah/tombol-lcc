(function (global) {
  const SOUND_LIST = [
    { id: 'bell', icon: '🔔', name: 'Bel LCC Klasik' },
    { id: 'buzzer', icon: '🚨', name: 'Buzzer Game Show' },
    { id: 'chime', icon: '✨', name: 'Chime Modern' },
    { id: 'coin', icon: '🪙', name: 'Koin Arcade' },
    { id: 'laser', icon: '⚡', name: 'Laser Sci-Fi' },
    { id: 'horn', icon: '📣', name: 'Airhorn Hype' },
    { id: 'fanfare', icon: '🎺', name: 'Terompet Fanfare' },
    { id: 'whistle', icon: '🎵', name: 'Peluit Wasit' },
    { id: 'gong', icon: '🥁', name: 'Gong Dramatis' },
    { id: 'boing', icon: '🤪', name: 'Boing Komedi' },
    { id: 'siren', icon: '🚓', name: 'Sirine Cepat' },
    { id: 'duck', icon: '🦆', name: 'Bebek Karet' },
  ];

  const SOUND_MAP = Object.fromEntries(SOUND_LIST.map((s) => [s.id, s]));

  let audioCtx = null;
  let onUnlockCb = null;

  function getContext() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    return audioCtx;
  }

  function unlock() {
    const ctx = getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (typeof onUnlockCb === 'function') onUnlockCb();
        })
        .catch(() => {});
    } else if (ctx.state === 'running') {
      if (typeof onUnlockCb === 'function') onUnlockCb();
      return true;
    }
    return false;
  }

  function isUnlocked() {
    return Boolean(audioCtx && audioCtx.state === 'running');
  }

  function onUnlock(cb) {
    onUnlockCb = cb;
  }

  function getMeta(id) {
    return SOUND_MAP[id] || SOUND_MAP.bell;
  }

  function play(presetId = 'bell') {
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const id = SOUND_MAP[presetId] ? presetId : 'bell';

    switch (id) {
      case 'bell': {
        // Bright metallic LCC desk bell
        const freqs = [880, 1760, 2637, 3520];
        const gains = [0.45, 0.25, 0.14, 0.08];
        const decays = [1.1, 0.8, 0.55, 0.35];
        freqs.forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(gains[i], now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + decays[i]);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + decays[i] + 0.05);
        });
        break;
      }

      case 'buzzer': {
        // Punchy classic game-show buzzer chord
        const freqs = [220, 277.18, 329.63, 440];
        freqs.forEach((f) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
          gain.gain.setValueAtTime(0.14, now + 0.42);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.7);
        });
        break;
      }

      case 'chime': {
        // Clean ascending modern chime (C6 -> G6)
        const notes = [
          { f: 1046.5, start: 0, dur: 0.35 },
          { f: 1567.98, start: 0.09, dur: 0.65 },
        ];
        notes.forEach((n) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.f, now + n.start);
          gain.gain.setValueAtTime(0.001, now + n.start);
          gain.gain.exponentialRampToValueAtTime(0.38, now + n.start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.start);
          osc.stop(now + n.start + n.dur + 0.05);
        });
        break;
      }

      case 'coin': {
        // Retro 8-bit arcade coin ding (B5 -> E6)
        const notes = [
          { f: 987.77, start: 0, dur: 0.09 },
          { f: 1318.51, start: 0.085, dur: 0.55 },
        ];
        notes.forEach((n) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(n.f, now + n.start);
          gain.gain.setValueAtTime(0.001, now + n.start);
          gain.gain.linearRampToValueAtTime(0.2, now + n.start + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.start);
          osc.stop(now + n.start + n.dur + 0.04);
        });
        break;
      }

      case 'laser': {
        // Snappy dual sci-fi laser zap
        [0, 0.13].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(1800, now + offset);
          osc.frequency.exponentialRampToValueAtTime(160, now + offset + 0.16);
          gain.gain.setValueAtTime(0.001, now + offset);
          gain.gain.linearRampToValueAtTime(0.28, now + offset + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.2);
        });
        break;
      }

      case 'horn': {
        // Hype stadium airhorn blast (double pump!)
        const blasts = [
          { start: 0, dur: 0.14 },
          { start: 0.17, dur: 0.52 },
        ];
        const detunes = [392, 396.5, 493.88, 587.33];
        blasts.forEach((b) => {
          detunes.forEach((f) => {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f * 0.94, now + b.start);
            osc.frequency.exponentialRampToValueAtTime(f, now + b.start + 0.03);
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1100, now + b.start);
            filter.Q.setValueAtTime(1.2, now + b.start);
            gain.gain.setValueAtTime(0.001, now + b.start);
            gain.gain.linearRampToValueAtTime(0.22, now + b.start + 0.015);
            gain.gain.setValueAtTime(0.2, now + b.start + b.dur - 0.06);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + b.start + b.dur);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + b.start);
            osc.stop(now + b.start + b.dur + 0.04);
          });
        });
        break;
      }

      case 'fanfare': {
        // Quick triumphant 3-note brass fanfare (C5 - E5 - G5 - C6)
        const notes = [
          { f: 523.25, start: 0, dur: 0.11 },
          { f: 659.25, start: 0.1, dur: 0.11 },
          { f: 783.99, start: 0.2, dur: 0.11 },
          { f: 1046.5, start: 0.3, dur: 0.45 },
        ];
        notes.forEach((n) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(n.f, now + n.start);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(2400, now + n.start);
          gain.gain.setValueAtTime(0.001, now + n.start);
          gain.gain.linearRampToValueAtTime(0.26, now + n.start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.start);
          osc.stop(now + n.start + n.dur + 0.04);
        });
        break;
      }

      case 'whistle': {
        // Trilled referee whistle (FM vibrato)
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(2850, now);
        osc.frequency.linearRampToValueAtTime(3100, now + 0.06);
        osc.frequency.setValueAtTime(3000, now + 0.45);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(34, now);
        lfoGain.gain.setValueAtTime(140, now);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.025);
        gain.gain.setValueAtTime(0.3, now + 0.42);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.62);
        lfo.stop(now + 0.62);
        break;
      }

      case 'gong': {
        // Deep resonant dramatic gong
        const partials = [
          { f: 146.8, g: 0.45, d: 1.8 },
          { f: 220.5, g: 0.3, d: 1.5 },
          { f: 311.2, g: 0.22, d: 1.2 },
          { f: 438.6, g: 0.16, d: 0.9 },
          { f: 615.0, g: 0.1, d: 0.6 },
        ];
        partials.forEach((p) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(p.f, now);
          osc.frequency.exponentialRampToValueAtTime(p.f * 0.96, now + p.d);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(p.g, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + p.d + 0.06);
        });
        break;
      }

      case 'boing': {
        // Playful cartoon spring boing
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(580, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(290, now + 0.55);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(16, now);
        lfoGain.gain.setValueAtTime(45, now);
        lfoGain.gain.exponentialRampToValueAtTime(5, now + 0.55);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.45, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.65);
        lfo.stop(now + 0.65);
        break;
      }

      case 'siren': {
        // Fast alternating police/emergency alert chirp
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(700, now);
        osc.frequency.linearRampToValueAtTime(1350, now + 0.16);
        osc.frequency.linearRampToValueAtTime(700, now + 0.32);
        osc.frequency.linearRampToValueAtTime(1350, now + 0.48);
        osc.frequency.linearRampToValueAtTime(800, now + 0.62);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
        gain.gain.setValueAtTime(0.22, now + 0.52);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
        break;
      }

      case 'duck': {
        // Funny rubber duck / quack-quack!
        [0, 0.21].forEach((offset) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(420, now + offset);
          osc.frequency.exponentialRampToValueAtTime(310, now + offset + 0.15);

          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1600, now + offset);
          filter.frequency.exponentialRampToValueAtTime(750, now + offset + 0.14);
          filter.Q.setValueAtTime(4.5, now + offset);

          gain.gain.setValueAtTime(0.001, now + offset);
          gain.gain.linearRampToValueAtTime(0.5, now + offset + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.17);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.19);
        });
        break;
      }
    }
  }

  function playResetTick() {
    const ctx = getContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  global.LccSounds = {
    LIST: SOUND_LIST,
    MAP: SOUND_MAP,
    getMeta,
    unlock,
    isUnlocked,
    onUnlock,
    play,
    playResetTick,
  };
})(window);
