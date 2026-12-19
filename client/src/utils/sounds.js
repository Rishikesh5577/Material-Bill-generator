// Studio-crafted modal UI sound engine
// Uses physical modal partials, micro-shaped transients, warmth EQ, and a subtle room Convolver reverb
// for restrained, hardware-grade POS & SaaS audio feedback (no toy beeps or pitch-sweep ringtones).

let audioCtx = null;
let dryBus = null;
let wetBus = null;
let noiseBuffer = null;
let soundEnabled = true;
let lastPlayedAt = 0;

function createNoiseBuffer(ctx, seconds = 0.4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Slightly pink-tilted noise sounds warmer and less fizzy than raw white noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.18) * 1.6;
  }
  return buffer;
}

function createStudioRoomIR(ctx, duration = 0.22) {
  const length = Math.floor(ctx.sampleRate * duration);
  const ir = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, 3.4);
      const raw = (Math.random() * 2 - 1) * env;
      // Damp high frequencies across the tail like a real acoustic room
      lp = lp * 0.65 + raw * 0.35;
      data[i] = lp * 0.55;
    }
  }
  return ir;
}

function getEngine() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    // Master warmth & gentle bus compression
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, audioCtx.currentTime);
    compressor.knee.setValueAtTime(16, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(3.5, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.1, audioCtx.currentTime);

    const warmth = audioCtx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(7500, audioCtx.currentTime);
    warmth.Q.setValueAtTime(0.5, audioCtx.currentTime);

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.9, audioCtx.currentTime);

    warmth.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    // Dry bus + subtle 16% acoustic room convolver wet bus
    dryBus = audioCtx.createGain();
    dryBus.gain.setValueAtTime(1.0, audioCtx.currentTime);
    dryBus.connect(warmth);

    const convolver = audioCtx.createConvolver();
    convolver.buffer = createStudioRoomIR(audioCtx, 0.22);

    wetBus = audioCtx.createGain();
    wetBus.gain.setValueAtTime(0.18, audioCtx.currentTime);
    wetBus.connect(convolver);
    convolver.connect(warmth);

    noiseBuffer = createNoiseBuffer(audioCtx, 0.4);
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return { ctx: audioCtx, dry: dryBus, wet: wetBus };
}

// Plays an acoustic modal partial stack (wood, ceramic, or glass chime)
function modalStrike(
  eng,
  {
    freq,
    partials = [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 2, gain: 0.24, decay: 0.55 },
      { ratio: 3.01, gain: 0.08, decay: 0.32 },
    ],
    duration = 0.09,
    delay = 0,
    gain = 0.09,
    wetSend = 0.5,
  }
) {
  const { ctx, dry, wet } = eng;
  const start = ctx.currentTime + delay;

  for (const p of partials) {
    const pFreq = freq * p.ratio;
    if (pFreq > 9500) continue;

    const pDur = Math.max(0.015, duration * p.decay);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pFreq, start);

    const peak = Math.max(0.0005, gain * p.gain);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.0025);
    env.gain.exponentialRampToValueAtTime(0.0001, start + pDur);

    osc.connect(env);
    env.connect(dry);

    if (wetSend > 0) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(wetSend, start);
      env.connect(send);
      send.connect(wet);
    }

    osc.start(start);
    osc.stop(start + pDur + 0.02);
  }
}

// Precision tactile contact transient (soft matte keycap, ceramic tap, paper slide)
function microTransient(
  eng,
  {
    freq = 2100,
    q = 2.0,
    duration = 0.014,
    delay = 0,
    gain = 0.07,
    type = 'bandpass',
    wetSend = 0.25,
  }
) {
  if (!noiseBuffer) return;
  const { ctx, dry, wet } = eng;
  const start = ctx.currentTime + delay;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, start);
  filter.Q.setValueAtTime(q, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.0018);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(dry);

  if (wetSend > 0) {
    const send = ctx.createGain();
    send.gain.setValueAtTime(wetSend, start);
    env.connect(send);
    send.connect(wet);
  }

  src.start(start);
  src.stop(start + duration + 0.015);
}

const WOOD_PARTIALS = [
  { ratio: 1, gain: 1, decay: 1 },
  { ratio: 2.58, gain: 0.16, decay: 0.42 },
  { ratio: 4.12, gain: 0.05, decay: 0.22 },
];

const GLASS_PARTIALS = [
  { ratio: 1, gain: 1, decay: 1 },
  { ratio: 2, gain: 0.28, decay: 0.65 },
  { ratio: 2.98, gain: 0.1, decay: 0.4 },
];

const SOUND_RECIPES = {
  // Subtle matte tactile switch click (clean, restrained, zero beep)
  click(eng) {
    microTransient(eng, { freq: 2400, q: 1.8, duration: 0.011, gain: 0.075, wetSend: 0.2 });
    modalStrike(eng, { freq: 220, partials: WOOD_PARTIALS, duration: 0.022, gain: 0.065, wetSend: 0.15 });
  },

  // Crisp precision ceramic tick for tab switches (Window Bill, Room Bill, Full Sum-up)
  tab(eng) {
    microTransient(eng, { freq: 3100, q: 2.4, duration: 0.009, gain: 0.055, wetSend: 0.3 });
    modalStrike(eng, { freq: 620, partials: WOOD_PARTIALS, duration: 0.028, gain: 0.055, wetSend: 0.3 });
  },

  // Light muted felt tap for sidebar / bottom navigation
  nav(eng) {
    microTransient(eng, { freq: 1650, q: 1.4, duration: 0.016, gain: 0.05, wetSend: 0.35 });
    modalStrike(eng, { freq: 440, partials: WOOD_PARTIALS, duration: 0.038, gain: 0.055, wetSend: 0.4 });
  },

  // Precision magnetic detent click for radios, checkboxes, mute, logout
  toggle(eng) {
    microTransient(eng, { freq: 3600, q: 2.8, duration: 0.008, gain: 0.065, wetSend: 0.15 });
    modalStrike(eng, { freq: 880, partials: WOOD_PARTIALS, duration: 0.018, gain: 0.045, wetSend: 0.2 });
  },

  // Solid damped low-thock + subtle glint for primary CTAs
  primary(eng) {
    microTransient(eng, { freq: 1900, q: 1.7, duration: 0.013, gain: 0.075, wetSend: 0.25 });
    modalStrike(eng, { freq: 195, partials: WOOD_PARTIALS, duration: 0.036, gain: 0.095, wetSend: 0.25 });
    modalStrike(eng, { freq: 784, partials: GLASS_PARTIALS, duration: 0.055, delay: 0.008, gain: 0.04, wetSend: 0.45 });
  },

  // Tight modern POS positive chime (+ Add, + New Bill, + Extra Charge)
  add(eng) {
    microTransient(eng, { freq: 2700, q: 2.2, duration: 0.01, gain: 0.05, wetSend: 0.3 });
    modalStrike(eng, { freq: 783.99, partials: GLASS_PARTIALS, duration: 0.075, gain: 0.065, wetSend: 0.6 }); // G5
    modalStrike(eng, { freq: 1174.66, partials: GLASS_PARTIALS, duration: 0.11, delay: 0.022, gain: 0.06, wetSend: 0.75 }); // D6
  },

  // Quiet damped lower wood-tap for Deduct (authoritative, never toy-like)
  deduct(eng) {
    microTransient(eng, { freq: 1150, q: 1.8, duration: 0.014, gain: 0.06, wetSend: 0.25 });
    modalStrike(eng, { freq: 293.66, partials: WOOD_PARTIALS, duration: 0.05, gain: 0.085, wetSend: 0.35 }); // D4
    modalStrike(eng, { freq: 220, partials: WOOD_PARTIALS, duration: 0.065, delay: 0.024, gain: 0.07, wetSend: 0.35 }); // A3
  },

  // Clean restrained low muted brush for Delete / Remove
  delete(eng) {
    microTransient(eng, { freq: 950, q: 1.1, duration: 0.028, gain: 0.07, wetSend: 0.25 });
    modalStrike(eng, { freq: 165, partials: WOOD_PARTIALS, duration: 0.048, gain: 0.085, wetSend: 0.25 });
  },

  // Precision double micro-tick for Edit / Rate edit
  edit(eng) {
    microTransient(eng, { freq: 3000, q: 2.5, duration: 0.008, gain: 0.05, wetSend: 0.2 });
    modalStrike(eng, { freq: 740, partials: WOOD_PARTIALS, duration: 0.024, gain: 0.045, wetSend: 0.25 });
    modalStrike(eng, { freq: 988, partials: WOOD_PARTIALS, duration: 0.028, delay: 0.028, gain: 0.04, wetSend: 0.3 });
  },

  // Apple Pay / Stripe-inspired crystal payment confirmation chime (Pay)
  pay(eng) {
    modalStrike(eng, { freq: 987.77, partials: GLASS_PARTIALS, duration: 0.16, gain: 0.065, wetSend: 0.85 }); // B5
    modalStrike(eng, { freq: 1479.98, partials: GLASS_PARTIALS, duration: 0.24, delay: 0.036, gain: 0.07, wetSend: 0.95 }); // F#6
  },

  // Subtle calm success confirmation chime (Save Bill, Save Settings)
  save(eng) {
    modalStrike(eng, { freq: 659.25, partials: GLASS_PARTIALS, duration: 0.11, gain: 0.06, wetSend: 0.7 }); // E5
    modalStrike(eng, { freq: 987.77, partials: GLASS_PARTIALS, duration: 0.16, delay: 0.03, gain: 0.06, wetSend: 0.8 }); // B5
  },

  // Crisp mechanical latch + studio ding (Save & Print)
  print(eng) {
    microTransient(eng, { freq: 2600, q: 2.2, duration: 0.014, gain: 0.08, wetSend: 0.2 });
    microTransient(eng, { freq: 1850, q: 2.0, duration: 0.014, delay: 0.034, gain: 0.065, wetSend: 0.2 });
    modalStrike(eng, { freq: 1046.5, partials: GLASS_PARTIALS, duration: 0.14, delay: 0.055, gain: 0.065, wetSend: 0.8 });
  },

  // Subtle silky document export chime (PDF)
  pdf(eng) {
    microTransient(eng, { freq: 2200, q: 1.0, duration: 0.036, gain: 0.045, wetSend: 0.45 });
    modalStrike(eng, { freq: 880, partials: GLASS_PARTIALS, duration: 0.09, delay: 0.015, gain: 0.055, wetSend: 0.65 });
    modalStrike(eng, { freq: 1318.51, partials: GLASS_PARTIALS, duration: 0.14, delay: 0.042, gain: 0.055, wetSend: 0.8 });
  },

  // Gentle damped macOS-style low knock for validation/network error
  error(eng) {
    modalStrike(eng, { freq: 175, partials: WOOD_PARTIALS, duration: 0.048, gain: 0.1, wetSend: 0.2 });
    modalStrike(eng, { freq: 145, partials: WOOD_PARTIALS, duration: 0.06, delay: 0.065, gain: 0.095, wetSend: 0.2 });
  },
};

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
}

export function playSound(type = 'click', { force = false } = {}) {
  if (!soundEnabled && !force) return;
  const now = performance.now();
  if (!force && now - lastPlayedAt < 35) return;
  lastPlayedAt = now;

  try {
    const engine = getEngine();
    if (!engine) return;
    const recipe = SOUND_RECIPES[type] || SOUND_RECIPES.click;
    recipe(engine);
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

export function classifyElementSound(el) {
  if (!el) return 'click';
  if (el.dataset?.sound) return el.dataset.sound;

  if (
    el.matches('input[type="radio"], input[type="checkbox"]') ||
    el.querySelector?.('input[type="radio"], input[type="checkbox"]')
  ) {
    return 'toggle';
  }

  const label = `${el.textContent || ''} ${el.getAttribute('title') || ''} ${el.getAttribute('aria-label') || ''}`
    .trim()
    .toLowerCase();
  const cls = typeof el.className === 'string' ? el.className : '';

  if (el.closest('nav') || (el.closest('aside') && el.tagName === 'A')) {
    return 'nav';
  }
  if (label.includes('save & print') || label.includes('print')) return 'print';
  if (label.includes('pdf') || label.includes('excel') || label.includes('download') || label.includes('export')) return 'pdf';
  if (label.includes('deduct') || label.includes('minus')) return 'deduct';
  if (/\bpay\b|payments/.test(label)) return 'pay';
  if (label.includes('delete') || label.includes('remove') || label.includes('trash')) return 'delete';
  if (label.includes('save') || label.includes('apply') || label.includes('confirm')) return 'save';
  if (label.includes('edit') || label.includes('rename') || label.includes('rate:')) return 'edit';
  if (label.includes('logout') || label.includes('sign out')) return 'toggle';
  if (label.includes('+') || /\b(add|new|create)\b/.test(label)) return 'add';
  if (cls.includes('bg-red-600') || cls.includes('bg-emerald-600') || cls.includes('bg-slate-900')) {
    return 'primary';
  }
  if (label.includes('bill') || label.includes('all in') || label.includes('only ')) return 'tab';

  return 'click';
}

export function installButtonSounds() {
  if (typeof window === 'undefined' || window.__buttonSoundsInstalled) return;
  window.__buttonSoundsInstalled = true;

  window.addEventListener(
    'click',
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      const interactive = target.closest(
        'button, a[href], [role="button"], input[type="radio"], input[type="checkbox"], label'
      );
      if (!interactive) return;

      // Ignore labels that don't wrap a radio/checkbox (e.g., plain text field labels)
      if (
        interactive.tagName === 'LABEL' &&
        !interactive.querySelector('input[type="radio"], input[type="checkbox"]')
      ) {
        return;
      }

      if (interactive.matches(':disabled') || interactive.getAttribute('aria-disabled') === 'true') {
        return;
      }

      const soundType = classifyElementSound(interactive);
      if (soundType === 'none') return;
      playSound(soundType);
    },
    { capture: true }
  );
}
