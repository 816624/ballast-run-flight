// Procedural WebAudio: engine pitch follows throttle and ballast load,
// scoop is filtered water noise, a good drop chimes, stall buzzes.

export function createBallastAudio() {
  let ctx = null, engineOsc = null, engineGain = null, noiseGain = null;
  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 900;
      noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
      noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
      noise.start();
    } catch { ctx = null; }
  }
  function blip(freq, dur = 0.16, gain = 0.12, type = 'sine') {
    if (!ctx) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    ensureStarted,
    updateEngine(throttle01, ballastFraction01, scooping, stalled) {
      if (!ctx) return;
      engineOsc.frequency.value = 62 + throttle01 * 74 - ballastFraction01 * 9;
      engineGain.gain.value = 0.028 + throttle01 * 0.035;
      noiseGain.gain.value = scooping ? 0.16 : stalled ? 0.05 : 0.008;
    },
    dropChime() { blip(880, 0.22); setTimeout(() => blip(1320, 0.28), 90); },
    fireOutFanfare() { [660, 880, 1100].forEach((f, i) => setTimeout(() => blip(f, 0.3, 0.14), i * 110)); },
    dumpWhoosh() { blip(180, 0.5, 0.16, 'triangle'); },
    scrapeThud() { blip(72, 0.35, 0.22, 'square'); },
    stallBuzz() { blip(1180, 0.12, 0.07, 'square'); },
    missionChime() { blip(1046, 0.25); setTimeout(() => blip(1568, 0.35), 120); },
  };
}
