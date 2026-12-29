// Музыка: у каждой сцены свой трек, assets/music/<id сцены>.m4a. Нет файла — на сцене тихо.
// Треки качаются в фоне по одному и только когда игра уже показалась: сначала текущий герой,
// потом следующий. Пока музыка выключена, не качается ничего. Готовит треки tools/music.sh.
import { SCENES } from '../data/scenes.ts';
import { shown } from './dom.ts';
import { dip, RATE, wake } from './sound.ts';

const KEY = 'potuzhnometr.music';
const files = import.meta.glob<string>('../../assets/music/*.m4a', {
  eager: true, query: '?url', import: 'default',
});

/** Треки, которые повторяются в такт: длина круга, с. Остальные доигрывают до конца и начинаются снова. */
const LOOPS: Record<string, number> = { arestovych: 88.276, marathon: 61.44, tck: 78.947, partners: 83.093, mindich: 69.76, border: 82.162 };
/** Запас по краям такого файла, с. */
const SPARE = 0.1;
/** Трек начинается словами «Доброго вечора, ми з України!»: на этой секунде круга они отзвучали. Навигатор их не перебивает. */
const WORDS: Record<string, number> = { border: 3.5 };

/** Громкость. Подобрана замером: на −16 LUFS исходника щелчок слышен даже в самых громких местах. За завесой — тише. */
const LEVEL = 0.28;
const QUIET = 0.35;
/** Пока герой говорит запись, музыка тише на 8 дБ. */
const DUCK = 0.4;
/** Плавность, с: за это время проходит две трети пути. Новый трек вступает быстрее, чем уходит старый,
 *  поэтому посередине перехода нет провала громкости. */
const RISE = 0.6;
const FALL = 0.9;
/** Выключили кнопкой или свернули вкладку: ждать плавного ухода незачем. */
const CUT = 0.06;
const RETRY_MS = 15_000;

interface Track {
  name: string;
  url: string;
  loading: boolean;
  /** Сжатый файл, около 1 МБ. Остаётся в памяти: переход не ждёт сети. */
  file: ArrayBuffer | null;
  unpacking: boolean;
  /** Распакованный звук, 30-40 МБ. Держим только у того, кто нужен сейчас. */
  sound: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
  gain: GainNode | null;
  /** К какой громкости трек идёт. */
  goal: number;
  /** С какого места звучит, с, и когда это началось по часам звука. */
  at: number;
  since: number;
  stop: ReturnType<typeof setTimeout> | undefined;
}

const tracks = new Map<string, Track>(Object.entries(files).map(([path, url]) => {
  const name = path.split('/').pop()!.replace('.m4a', '');
  return [name, {
    name, url, loading: false, file: null, unpacking: false, sound: null, source: null, gain: null,
    goal: 0, at: LOOPS[name] ? SPARE : 0, since: 0, stop: undefined,
  }];
}));

let on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch { /* хранилище закрыто */ }
let ctx: AudioContext | null = null;
/** Общая ручка всех треков: на ней музыка уступает голосу. */
let bus: GainNode | null = null;
/** Игра показалась, можно занимать сеть. */
let settled = false;
let wanted = '';
let upcoming = '';
let quiet = false;
/** До какого времени кто-то говорит, по часам звука. */
let spoken = 0;

export const isMusicOn = () => on;

export function setMusic(value: boolean): void {
  on = value;
  try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* хранилище закрыто */ }
  fetchNext();
  mix(value ? FALL : CUT);
}

/** Герой сменился: его трек плавно вступает, прежний уходит. Тот, что играл раньше, продолжит с того же места. */
export function tune(index: number): void {
  wanted = SCENES[index]!.id;
  upcoming = SCENES[index + 1]?.id ?? '';
  quiet = false;
  fetchNext();
  mix();
}

/** Завеса закрылась: музыка отходит на второй план, а трек нового героя готовится к выходу. */
export function hush(): void {
  quiet = true;
  mix();
  const next = tracks.get(upcoming);
  if (on && next) void unpack(next);
}

/** Герой заговорил, реплика длится столько секунд. 0 — его перебили, музыка возвращается сразу.
 *  to — насколько она отходит: под частыми кусками на клики меньше, иначе она бы качалась. */
export function duck(seconds: number, to = DUCK): void {
  if (!bus) return;
  dip(bus, to, seconds);
  spoken = bus.context.currentTime + seconds;
}

/** Сколько мс ещё звучат слова, с которых начинается трек. 0 — их нет, они позади или музыка не играет. */
export function lyrics(): number {
  const track = tracks.get(wanted);
  const until = WORDS[wanted];
  if (!on || !ctx || !track?.source || !until) return 0;
  return Math.max(0, until - (track.at - SPARE + ctx.currentTime - track.since)) * 1000;
}

/** Хвилина мовчання: музыка почти смолкает на столько секунд. */
export function still(seconds: number): void {
  if (bus) dip(bus, 0.05, seconds);
}

/** Зовётся на каждое касание и клавишу: до первого из них браузер звук не разрешает. */
export function wakeMusic(): void {
  ctx = wake();
  if (ctx && !bus) {
    bus = ctx.createGain();
    bus.connect(ctx.destination);
  }
  mix();
}

/** Сводит всё к одному правилу: нужный трек слышен, остальные стихают и останавливаются. */
function mix(fall = FALL): void {
  let next = on && !document.hidden ? tracks.get(wanted) : undefined;
  if (next && !next.sound) {
    void unpack(next);
    // Нужный ещё не готов: пусть пока звучит прежний, тишина хуже.
    next = [...tracks.values()].find(({ goal }) => goal > 0);
    if (!next) return;
  }
  if (!ctx) return;
  for (const track of tracks.values()) {
    if (track === next) raise(track, quiet ? LEVEL * QUIET : LEVEL);
    else lower(track, fall);
  }
}

function raise(track: Track, goal: number): void {
  if (track.goal === goal) return;
  clearTimeout(track.stop);
  track.goal = goal;
  if (!track.source) start(track);
  fade(track, goal, RISE);
}

function lower(track: Track, fall: number): void {
  if (!track.source || (!track.goal && fall === FALL)) return;
  track.goal = 0;
  fade(track, 0, fall);
  clearTimeout(track.stop);
  track.stop = setTimeout(() => stop(track), fall * 6000);
}

function fade(track: Track, to: number, time: number): void {
  track.gain!.gain.cancelScheduledValues(ctx!.currentTime);
  track.gain!.gain.setTargetAtTime(to, ctx!.currentTime, time);
}

function start(track: Track): void {
  if (!track.gain) {
    track.gain = ctx!.createGain();
    track.gain.gain.value = 0;
    track.gain.connect(bus!);
  }
  const loop = LOOPS[track.name];
  // Трек приехал, когда навигатор уже говорит: тогда без слов, сразу с музыки.
  if (track.at === SPARE && ctx!.currentTime < spoken) track.at += WORDS[track.name] ?? 0;
  const source = ctx!.createBufferSource();
  source.buffer = track.sound;
  source.loop = true;
  if (loop) { source.loopStart = SPARE; source.loopEnd = SPARE + loop; }
  source.connect(track.gain);
  source.start(0, track.at);
  track.since = ctx!.currentTime;
  track.source = source;
}

function stop(track: Track): void {
  if (!track.source) return;
  const [from, length] = LOOPS[track.name] ? [SPARE, LOOPS[track.name]!] : [0, track.sound!.duration];
  track.at = from + (track.at - from + ctx!.currentTime - track.since) % length;
  track.source.stop();
  track.source.disconnect();
  track.source = null;
  forget(track);
}

/** Распакованный звук большой: лишний отпускаем. */
function forget(track: Track): void {
  if (!track.source && track.name !== wanted && !(quiet && track.name === upcoming)) track.sound = null;
}

/** Нужный сейчас трек качается сразу, следующий — когда сеть свободна. */
function fetchNext(): void {
  if (!on || !settled) return;
  const now = tracks.get(wanted);
  const later = tracks.get(upcoming);
  if (now && !now.file) void load(now);
  else if (later && !later.file && ![...tracks.values()].some(({ loading }) => loading)) void load(later);
}

async function load(track: Track): Promise<void> {
  if (track.loading) return;
  track.loading = true;
  try {
    const answer = await fetch(track.url, { priority: 'low' });
    if (!answer.ok) throw new Error(String(answer.status));
    track.file = await answer.arrayBuffer();
  } catch {
    setTimeout(fetchNext, RETRY_MS);
    return;
  } finally {
    track.loading = false;
  }
  mix();
  fetchNext();
}

/** В Safari это полторы секунды, поэтому начинаем заранее: до первого клика и пока закрыта завеса. */
async function unpack(track: Track): Promise<void> {
  if (!track.file || track.sound || track.unpacking) return;
  track.unpacking = true;
  try {
    // Браузер забирает отданную память себе, поэтому отдаём копию.
    track.sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(track.file.slice(0));
  } catch {
    // Браузер не знает этого формата: на сцене будет тихо.
    tracks.delete(track.name);
  }
  track.unpacking = false;
  mix();
  forget(track);
}

void shown.then(() => { settled = true; fetchNext(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void ctx?.resume();
  mix(CUT);
});
