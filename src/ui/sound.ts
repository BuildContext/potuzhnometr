// Щелчки, фанфары и бубнёж героев целиком синтезируются в браузере, файлов нет.
// Музыка — в music.ts, записанные реплики — в voice.ts.
const MUTE_KEY = 'potuzhnometr.mute';

let ctx: AudioContext | null = null;
let out: GainNode;
/** Щелчки, фанфары и бубнёж: всё, что уступает записанной реплике. */
let effects: GainNode;
/** Во сколько раз они тише под репликой. Замер: без этого крит поверх голоса даёт искажение. */
const UNDER_VOICE = 0.4;
let noise: AudioBuffer;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* хранилище закрыто */ }

export const isMuted = () => muted;

export function setMuted(value: boolean): void {
  muted = value;
  try { localStorage.setItem(MUTE_KEY, value ? '1' : '0'); } catch { /* хранилище закрыто */ }
  if (ctx) out.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02);
}

/** Собирает цепочку. Отдельно от wake, чтобы проверить звук без колонок. */
export function wire(context: BaseAudioContext): GainNode {
  const master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  // Поднимаем уже после ограничителя: щелчки и голоса должны быть слышны поверх музыки.
  const lift = context.createGain();
  lift.gain.value = 2.5;
  master.connect(limiter).connect(lift).connect(context.destination);
  noise = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return master;
}

/** Частота одна везде: тогда музыку можно распаковать заранее, ещё до первого касания. */
export const RATE = 48_000;

// Chrome на полсекунды замирает, когда звук включают впервые, и приходилось это на самый первый клик.
// Вопрос о списке устройств будит звук заранее. Разрешений у игрока он не просит.
if ('userAgentData' in navigator) navigator.mediaDevices?.enumerateDevices().catch(() => {});

let allowed = () => {};
/** Браузер разрешил звук. Случается один раз, после первого касания. */
export const soundAllowed = new Promise<void>((done) => { allowed = done; });

/** Браузер разрешает звук только после первого касания, поэтому зовём из обработчика. */
export function wake(): AudioContext | null {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return null;
    ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE });
    out = wire(ctx);
    effects = ctx.createGain();
    effects.connect(out);
  }
  if (ctx.state === 'running') allowed();
  else void ctx.resume().then(allowed, () => {});
  return ctx;
}

/** Куда включать записанные реплики: та же цепочка, что у щелчков, и та же кнопка звука. */
export const voiceOut = (): GainNode | null => (ctx?.state === 'running' ? out : null);

/** Громкость отходит на столько секунд и возвращается. 0 — вернуть сразу. */
export function dip(node: GainNode, to: number, seconds: number): void {
  const t = node.context.currentTime;
  node.gain.cancelScheduledValues(t);
  if (seconds) node.gain.setTargetAtTime(to, t, 0.06);
  node.gain.setTargetAtTime(1, t + seconds, 0.35);
}

export function duckEffects(seconds: number): void {
  if (ctx) dip(effects, UNDER_VOICE, seconds);
}

interface Tone { freq: number; to?: number; at?: number; len: number; gain: number; type?: OscillatorType }

function tone(c: BaseAudioContext, dest: AudioNode, { freq, to, at = 0, len, gain, type = 'sine' }: Tone): void {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + len);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(env).connect(dest);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function hiss(c: BaseAudioContext, dest: AudioNode, at: number, len: number, gain: number, freq: number, q = 1): void {
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const env = c.createGain();
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(env).connect(dest);
  src.start(t, Math.random() * 0.3);
  src.stop(t + len + 0.02);
}

const semitone = (n: number) => 2 ** (n / 12);

export const SOUNDS = {
  /** Чем ближе стрелка к пределу, тем выше тон: слышно, что вот-вот. */
  click(c: BaseAudioContext, d: AudioNode, fill = 0) {
    const f = 185 * semitone(fill * 9 + (Math.random() - 0.5) * 0.7);
    tone(c, d, { freq: f * 1.5, to: f, len: 0.085, gain: 0.5, type: 'triangle' });
    hiss(c, d, 0, 0.03, 0.22, 2600);
  },
  crit(c: BaseAudioContext, d: AudioNode) {
    [0, 7, 12].forEach((n) => tone(c, d, { freq: 220 * semitone(n), len: 0.42, gain: 0.2, type: 'sawtooth' }));
    tone(c, d, { freq: 130, to: 46, len: 0.32, gain: 0.8 });
    hiss(c, d, 0, 0.18, 0.3, 1400);
  },
  buy(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 523, len: 0.09, gain: 0.3, type: 'square' });
    tone(c, d, { freq: 784, at: 0.065, len: 0.16, gain: 0.3, type: 'square' });
    hiss(c, d, 0, 0.05, 0.25, 3200);
  },
  reveal(c: BaseAudioContext, d: AudioNode) {
    [0, 4, 7].forEach((n, i) => tone(c, d, { freq: 659 * semitone(n), at: i * 0.05, len: 0.14, gain: 0.13, type: 'triangle' }));
  },
  full(c: BaseAudioContext, d: AudioNode) {
    [0, 5, 9, 12].forEach((n, i) => tone(c, d, { freq: 392 * semitone(n), at: i * 0.075, len: 0.32, gain: 0.26, type: 'triangle' }));
  },
  shift(c: BaseAudioContext, d: AudioNode) {
    for (let i = 0; i < 6; i++) hiss(c, d, i * 0.045, 0.035, 0.32, 1500 + i * 260, 4);
    tone(c, d, { freq: 330, to: 660, at: 0.05, len: 0.28, gain: 0.2, type: 'triangle' });
  },
  /** Стекло треснуло. Чуть позже щелчка шкалы, иначе сольётся с ним. */
  crack(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0.26, 0.05, 0.5, 5200, 1.5);
    [3100, 4300, 2500, 5200].forEach((freq, i) => tone(c, d, { freq, to: freq * 0.96, at: 0.27 + i * 0.035, len: 0.1 + i * 0.03, gain: 0.1 }));
  },
  /** Трещотка ключа и звонок: готово. */
  repair(c: BaseAudioContext, d: AudioNode) {
    for (let i = 0; i < 7; i++) hiss(c, d, i * 0.05, 0.022, 0.42, 2500 + (i % 2) * 800, 5);
    tone(c, d, { freq: 1318, at: 0.38, len: 0.5, gain: 0.2, type: 'triangle' });
    tone(c, d, { freq: 1976, at: 0.38, len: 0.38, gain: 0.1 });
  },
  flap(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.025, 0.12, 1900, 3);
  },
  /** Кнопка диктофона и шорох ленты. */
  tape(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.03, 0.5, 2100, 2);
    tone(c, d, { freq: 190, to: 95, at: 0.01, len: 0.07, gain: 0.5 });
    hiss(c, d, 0.09, 0.55, 0.1, 5200, 0.6);
    tone(c, d, { freq: 980, at: 0.2, len: 0.09, gain: 0.1, type: 'square' });
  },
  event(c: BaseAudioContext, d: AudioNode) {
    [0, 5].forEach((n, i) => tone(c, d, { freq: 587 * semitone(n), at: i * 0.13, len: 0.26, gain: 0.24, type: 'triangle' }));
  },
  /** Свет погас: гул падает и замолкает. */
  dark(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 150, to: 38, len: 0.75, gain: 0.55, type: 'sawtooth' });
    hiss(c, d, 0, 0.05, 0.4, 1200);
  },
  /** Надворі щось шарудить. */
  cardboard(c: BaseAudioContext, d: AudioNode) {
    for (let i = 0; i < 9; i++) hiss(c, d, i * 0.09 + Math.random() * 0.04, 0.09, 0.2, 900 + Math.random() * 900, 0.8);
  },
  /** «Мяв». good — довольное, тон взлетает, иначе короткое и ворчливое. */
  meow(c: BaseAudioContext, d: AudioNode, good = 1) {
    const [at, len, from, top, to] = good ? [0.12, 0.62, 470, 760, 500] : [0.05, 0.42, 430, 520, 300];
    const t = c.currentTime + at;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(top, t + len * 0.3);
    osc.frequency.exponentialRampToValueAtTime(to, t + len);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5, t + len * 0.18);
    env.gain.setValueAtTime(0.5, t + len * 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    // Рот открывается и закрывается: «м-я-в».
    for (const [shut, open, end, q, g] of [[330, 1050, 480, 4, 1], [2300, 1750, 900, 6, 0.6]] as const) {
      const band = c.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = q;
      band.frequency.setValueAtTime(shut, t);
      band.frequency.exponentialRampToValueAtTime(open, t + len * 0.35);
      band.frequency.exponentialRampToValueAtTime(end, t + len);
      const level = c.createGain();
      level.gain.value = g;
      osc.connect(band).connect(level).connect(env);
    }
    env.connect(d);
    osc.start(t);
    osc.stop(t + len + 0.02);
  },
  curtain(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.7, 0.2, 700, 0.7);
    for (let i = 0; i < 16; i++) hiss(c, d, 0.5 + i * 0.05, 0.05, 0.08 + i * 0.012, 420, 1.2);
  },
  stamp(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 170, to: 60, len: 0.16, gain: 0.75 });
    hiss(c, d, 0, 0.06, 0.35, 900);
  },
  /** Вокзал: дін-дон-дін перед объявлением. Удар по металлу: основной тон и два призвука, они гаснут раньше. */
  chime(c: BaseAudioContext, d: AudioNode) {
    [784, 659, 523].forEach((freq, i) => {
      for (const [k, gain, len] of [[1, 0.3, 0.95], [2.01, 0.1, 0.5], [3.02, 0.05, 0.28]] as const) tone(c, d, { freq: freq * k, at: i * 0.34, len, gain });
    });
  },
  /* миниигры */

  /** «Піп» в эфире: тот самый тон, 1000 Гц. */
  beep(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 1000, len: 0.34, gain: 0.34 });
    tone(c, d, { freq: 1000, len: 0.3, gain: 0.2 });
  },
  /** Капля упала в чашку. */
  drop(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 620, to: 1500, at: 0.26, len: 0.09, gain: 0.32 });
    tone(c, d, { freq: 980, to: 2100, at: 0.33, len: 0.06, gain: 0.14 });
  },
  card(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.09, 0.26, 3400, 0.8);
    tone(c, d, { freq: 260, to: 170, at: 0.02, len: 0.05, gain: 0.14, type: 'triangle' });
  },
  /** Шлагбаум упал на крышу. */
  clank(c: BaseAudioContext, d: AudioNode) {
    [[412, 0.34, 0.5], [871, 0.16, 0.34], [1320, 0.1, 0.24]].forEach(([freq, gain, len]) => tone(c, d, { freq: freq!, len: len!, gain: gain!, type: 'triangle' }));
    tone(c, d, { freq: 120, to: 48, len: 0.2, gain: 0.7 });
    hiss(c, d, 0, 0.09, 0.45, 2300, 1.4);
  },
  /** Один такт мотора. speed — от 0 до 1. */
  motor(c: BaseAudioContext, d: AudioNode, speed = 0) {
    tone(c, d, { freq: 62 + 46 * speed, to: 44 + 30 * speed, len: 0.085, gain: 0.26, type: 'triangle' });
    hiss(c, d, 0, 0.04, 0.05, 420);
  },
  /** Один такт дрона. up — набирает высоту: жужжит тоньше. */
  buzz(c: BaseAudioContext, d: AudioNode, up = 0) {
    const f = 176 * semitone(up * 5 + Math.random() * 0.4);
    tone(c, d, { freq: f, len: 0.13, gain: 0.045, type: 'sawtooth' });
    tone(c, d, { freq: f * 2.02, len: 0.12, gain: 0.03, type: 'triangle' });
  },
  /** Колода легла на камень. */
  log(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 210, to: 84, len: 0.14, gain: 0.7, type: 'triangle' });
    tone(c, d, { freq: 330, to: 190, at: 0.07, len: 0.09, gain: 0.26, type: 'triangle' });
    hiss(c, d, 0, 0.05, 0.4, 700);
  },
  splash(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.5, 0.4, 950, 0.5);
    hiss(c, d, 0.08, 0.36, 0.2, 2600, 0.6);
    for (let i = 0; i < 4; i++) tone(c, d, { freq: 420 + Math.random() * 500, to: 1100 + Math.random() * 500, at: 0.18 + i * 0.08, len: 0.06, gain: 0.08 });
  },
  /** Турбина: свист набирает высоту. */
  jet(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 130, to: 620, len: 0.9, gain: 0.16, type: 'sawtooth' });
    hiss(c, d, 0, 1.1, 0.24, 1500, 0.6);
  },
  boom(c: BaseAudioContext, d: AudioNode) {
    tone(c, d, { freq: 120, to: 30, len: 0.7, gain: 1 });
    hiss(c, d, 0, 0.55, 0.6, 420, 0.5);
    hiss(c, d, 0.1, 0.8, 0.16, 1700, 0.5);
  },
  /** Не вышло: два тона вниз. */
  miss(c: BaseAudioContext, d: AudioNode) {
    [[311, 294, 0, 0.2], [262, 208, 0.21, 0.42]].forEach(([freq, to, at, len]) => tone(c, d, { freq: freq!, to: to!, at: at!, len: len!, gain: 0.24, type: 'triangle' }));
  },
  /** Згоріло: загорелось, трещит и сползает вниз. */
  burn(c: BaseAudioContext, d: AudioNode) {
    hiss(c, d, 0, 0.9, 0.3, 700, 0.5);
    for (let i = 0; i < 16; i++) hiss(c, d, 0.1 + i * 0.06 + Math.random() * 0.04, 0.03, 0.12 + Math.random() * 0.22, 1800 + Math.random() * 2600, 3);
    [349, 330, 311, 262].forEach((freq, i) => tone(c, d, { freq, to: freq * 0.97, at: i * 0.24, len: i === 3 ? 0.7 : 0.22, gain: 0.2, type: 'triangle' }));
  },
  fanfare(c: BaseAudioContext, d: AudioNode) {
    const notes: [number, number, number][] = [[0, 0, 0.16], [0, 0.17, 0.1], [0, 0.28, 0.1], [5, 0.4, 0.26], [9, 0.62, 0.2], [12, 0.82, 0.8]];
    for (const [n, at, len] of notes) {
      tone(c, d, { freq: 349 * semitone(n), at, len: len + 0.12, gain: 0.17, type: 'sawtooth' });
      tone(c, d, { freq: 349 * semitone(n - 5), at, len: len + 0.12, gain: 0.12, type: 'square' });
    }
    hiss(c, d, 0.82, 1.1, 0.26, 5200, 0.5);
  },
};

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName, value?: number): void {
  if (!ctx || muted || ctx.state !== 'running') return;
  SOUNDS[name](ctx, effects, value);
}

/* ---------- голоса: смешной бубнёж, у пса лай ---------- */

export type VoiceEvent = 'phrase' | 'crit' | 'buy' | 'hello';

interface Timbre {
  /** Высота голоса, Гц. */
  pitch: number;
  /** Насколько гуляет интонация, полутона. */
  swing: number;
  /** Слогов в секунду. */
  speed: number;
  /** Хрипотца 0-1. */
  rasp: number;
  /** Женский голос: во сколько раз его резонансы выше мужских. Одной высоты мало, без них выходит мужской фальцет. */
  tract?: number;
  /** Лает, а не бубнит. За раз не больше стольких «гав». */
  barks?: number;
  /** Не говорит вовсе: пищит калькулятор или гудит телефон. За раз не больше стольких сигналов. */
  beeps?: number;
}

const TIMBRES: Record<string, Timbre> = {
  patron: { pitch: 390, swing: 3, speed: 4.4, rasp: 0, barks: 3 },
  arestovych: { pitch: 98, swing: 2, speed: 5.2, rasp: 0.08 },
  zelensky: { pitch: 124, swing: 4.5, speed: 7, rasp: 0.6 },
  host: { pitch: 224, swing: 5, speed: 6.4, rasp: 0, tract: 1.18 },
  officer: { pitch: 84, swing: 1.5, speed: 6, rasp: 0.75 },
  diplomat: { pitch: 112, swing: 3, speed: 4.6, rasp: 0.05 },
  johnson: { pitch: 118, swing: 4.5, speed: 6.2, rasp: 0.2 },
  trump: { pitch: 101, swing: 3.5, speed: 5, rasp: 0.35 },
  // Калькулятор, а после отъезда хозяина длинные гудки.
  mindich: { pitch: 1250, swing: 9, speed: 7.5, rasp: 0, beeps: 5 },
  mindich_gone: { pitch: 425, swing: 0, speed: 1.6, rasp: 0, beeps: 2 },
};

const VOWELS: [number, number][] = [[730, 1090], [570, 840], [440, 1700], [330, 900], [640, 1300]];

/** «Гав»: тон взлетает и сразу падает, поверх него — шумный выдох. */
function bark(c: BaseAudioContext, dest: AudioNode, at: number, pitch: number, len: number): void {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(pitch * 1.9, t + len * 0.25);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.62, t + len);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.42, t + 0.014);
  env.gain.setValueAtTime(0.42, t + len * 0.42);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  for (const [f, q, g] of [[820, 2.2, 0.75], [1750, 4, 0.45], [2900, 5, 0.16]] as const) {
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(f * 0.8, t);
    band.frequency.linearRampToValueAtTime(f * 1.15, t + len * 0.3);
    band.frequency.linearRampToValueAtTime(f * 0.7, t + len);
    band.Q.value = q;
    const level = c.createGain();
    level.gain.value = g;
    osc.connect(band).connect(level).connect(env);
  }
  env.connect(dest);
  osc.start(t);
  osc.stop(t + len + 0.02);
  hiss(c, dest, at, len * 0.55, 0.12, 1500, 0.8);
}

export function mumble(c: BaseAudioContext, dest: AudioNode, hero: string, syllables: number, event: VoiceEvent): number {
  const v = TIMBRES[hero] ?? TIMBRES.arestovych!;
  const step = 1 / v.speed;
  if (v.barks) {
    // Последнее «гав» чуть ниже и длиннее, а на крите все выше.
    for (let i = 0; i < syllables; i++) {
      const last = i === syllables - 1;
      const lift = (event === 'crit' ? 3 : 0) - (last ? 2 : 0) + (Math.random() - 0.5) * v.swing;
      bark(c, dest, 0.02 + i * step, v.pitch * semitone(lift), last ? 0.17 : 0.13);
    }
    return syllables * step;
  }
  if (v.beeps) {
    for (let i = 0; i < syllables; i++) {
      tone(c, dest, { freq: v.pitch * semitone((Math.random() - 0.5) * v.swing), at: 0.02 + i * step, len: step * 0.62, gain: 0.3, type: v.swing ? 'square' : 'sine' });
    }
    return syllables * step;
  }
  let t = c.currentTime + 0.02;
  for (let i = 0; i < syllables; i++) {
    const len = step * (0.7 + Math.random() * 0.45);
    // Фраза к концу опускается, а выкрик поднимается.
    const slope = event === 'crit' ? i * 1.4 : -2.5 * (i / Math.max(1, syllables - 1));
    const freq = v.pitch * semitone(slope + (Math.random() - 0.5) * v.swing);
    const [f1, f2] = VOWELS[Math.floor(Math.random() * VOWELS.length)]!;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 1.06, t);
    osc.frequency.linearRampToValueAtTime(freq * 0.95, t + len);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(1, t + 0.022);
    env.gain.setValueAtTime(1, t + len * 0.6);
    env.gain.linearRampToValueAtTime(0.0001, t + len);
    if (v.rasp) {
      const growl = c.createOscillator();
      const depth = c.createGain();
      growl.type = 'square';
      growl.frequency.value = 27 + Math.random() * 12;
      depth.gain.value = v.rasp * 0.35;
      growl.connect(depth).connect(env.gain);
      growl.start(t);
      growl.stop(t + len);
    }
    // У высокого голоса обертоны редкие: резонансы шире, иначе слог то свистит, то пропадает. Плюс мягкий низ,
    // третий резонанс и немного дыхания: по ним и слышно, что говорит женщина.
    const bands: [number, number, number][] = v.tract
      ? [[f1 * v.tract, 2.6, f1 / 2000], [f2 * v.tract, 6, 0.24], [2700 * v.tract, 7, 0.16], [freq, 1.6, 0.05]]
      : [[f1, 6, 0.55], [f2, 9, 0.3]];
    if (v.tract) hiss(c, env, t - c.currentTime, len, 0.035, 4200, 0.9);
    for (const [f, q, g] of bands) {
      const band = c.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = f * (0.95 + Math.random() * 0.1);
      band.Q.value = q;
      const level = c.createGain();
      level.gain.value = g;
      osc.connect(band).connect(level).connect(env);
    }
    env.connect(dest);
    osc.start(t);
    osc.stop(t + len + 0.02);
    t += step;
  }
  return syllables * step;
}

let voiceFreeAt = 0;
let speech: GainNode | null = null;

/** Герой переходит на записанную реплику: бубнёж под ней не нужен. */
export function hushMumble(): void {
  if (ctx) speech?.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
}

/** Герой говорит. mouth зовётся на каждый слог, чтобы рот двигался в такт.
 *  Возвращает false, если он ещё не договорил прошлое. */
export function playVoice(event: VoiceEvent, hero: string, text: string, mouth: (open: boolean) => void): boolean {
  const now = performance.now();
  const urgent = event !== 'phrase';
  if (!urgent && now < voiceFreeAt) return false;
  const v = TIMBRES[hero] ?? TIMBRES.arestovych!;
  const syllables = Math.min(v.barks ?? v.beeps ?? 8, Math.max(2, Math.min(event === 'crit' ? 3 : 8, Math.round(text.length / 5))));
  const seconds = syllables / v.speed;
  if (ctx && !muted && ctx.state === 'running' && now >= voiceFreeAt - 250) {
    const level = ctx.createGain();
    level.gain.value = event === 'crit' ? 0.85 : 0.55;
    level.connect(effects);
    speech = level;
    mumble(ctx, level, hero, syllables, event);
  }
  for (let i = 0; i < syllables; i++) {
    setTimeout(() => mouth(true), (i * 1000) / v.speed);
    setTimeout(() => mouth(false), ((i + 0.55) * 1000) / v.speed);
  }
  // Пауза после фразы: при быстрых кликах голос не должен превращаться в гул.
  voiceFreeAt = now + seconds * 1000 + (urgent ? 300 : 900);
  return true;
}
