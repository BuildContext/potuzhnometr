// Записанные реплики героев: assets/voice/<id сцены>_intro.m4a звучит, когда герой выходит к игроку,
// _1, _2, _3… — по очереди на попапах с бонусом. Слова к ним в texts.ts, готовит записи tools/voice.sh.
// Нет записи — герой бубнит, как раньше (sound.ts). Качаются в фоне по одной и только когда игра уже
// показалась: сначала все у текущего героя, потом заставка следующего. Без звука не качается ничего.
import { SCENES } from '../data/scenes.ts';
import { shown } from './dom.ts';
import { duck } from './music.ts';
import { duckEffects, hushMumble, isMuted, RATE, voiceOut } from './sound.ts';

const files = import.meta.glob<string>('../../assets/voice/*.m4a', {
  eager: true, query: '?url', import: 'default',
});

/** Громкость записи. Подобрана замером: речь на 9 дБ громче музыки, а вместе с критом ещё нет искажений. */
const LEVEL = 0.36;
/** Запись ещё качается или звук только включается: столько мс реплика имеет смысл, потом момент упущен. */
const PATIENCE_MS = 2500;
const RETRY_MS = 15_000;
/** Рот переключается не чаще, с. */
const LIP = 0.05;

type Mouth = (open: boolean) => void;
interface Clip { name: string; url: string; sound: AudioBuffer | null; lips: boolean[] }
interface Line { clip: Clip; mouth: Mouth }

const clips = new Map<string, Clip>(Object.entries(files).map(([path, url]) => {
  const name = path.split('/').pop()!.replace('.m4a', '');
  return [name, { name, url, sound: null, lips: [] }];
}));

let queue: string[] = [];
let busy = false;
let settled = false;
/** Что звучит сейчас. */
let now: (Line & { source: AudioBufferSourceNode; gain: GainNode; from: number; open: boolean }) | null = null;
/** Что прозвучит, если успеет. */
let late: (Line & { until: number }) | null = null;

const find = (scene: number, part: 'intro' | number) => clips.get(`${SCENES[scene]!.id}_${part}`);

export const hasLine = (scene: number, part: 'intro' | number) => !isMuted() && !!find(scene, part);

/** Герой говорит запись, прежняя обрывается. false — записи нет или звук выключен. */
export function sayLine(scene: number, part: 'intro' | number, mouth: Mouth): boolean {
  cut();
  const clip = find(scene, part);
  if (!clip || isMuted()) return false;
  late = { clip, mouth, until: performance.now() + PATIENCE_MS };
  startLate();
  return true;
}

function startLate(): void {
  if (!late) return;
  const line = late;
  if (performance.now() > line.until) late = null;
  else if (line.clip.sound && voiceOut()) { late = null; start(line); }
}

export const talking = () => !!now || !!late;

function start({ clip, mouth }: Line): void {
  const out = voiceOut()!;
  const c = out.context;
  hushMumble();
  const source = c.createBufferSource();
  source.buffer = clip.sound;
  const gain = c.createGain();
  gain.gain.value = LEVEL;
  source.connect(gain).connect(out);
  source.start();
  makeRoom(clip.sound!.duration);
  const line = { clip, mouth, source, gain, from: c.currentTime, open: false };
  source.onended = () => { if (now === line) { now = null; mouth(false); } };
  now = line;
}

/** Музыка и щелчки отходят, пока герой говорит. */
function makeRoom(seconds: number): void {
  duck(seconds);
  duckEffects(seconds);
}

/** Обрывает реплику: сцена сменилась, вкладку свернули, началась следующая. */
export function cut(): void {
  late = null;
  if (!now) return;
  const { source, gain, mouth } = now;
  now = null;
  const t = gain.context.currentTime;
  gain.gain.setTargetAtTime(0, t, 0.02);
  source.stop(t + 0.12);
  makeRoom(0);
  mouth(false);
}

/** Каждый кадр: опоздавшая реплика вступает, рот двигается по громкости записи. */
export function voiceFrame(): void {
  startLate();
  if (!now) return;
  const c = now.gain.context as AudioContext;
  const open = now.clip.lips[Math.floor((c.currentTime - (c.outputLatency || 0) - now.from) / LIP)] ?? false;
  if (open === now.open) return;
  now.open = open;
  now.mouth(open);
}

/** Где рот открыт. На слоге громко, между слогами тише соседей; долго открытым не держим. */
function lipsOf(sound: AudioBuffer): boolean[] {
  const data = sound.getChannelData(0);
  const size = Math.round(sound.sampleRate * LIP);
  const loud: number[] = [];
  for (let from = 0; from + size <= data.length; from += size) {
    let sum = 0;
    for (let i = from; i < from + size; i++) sum += data[i]! ** 2;
    loud.push(Math.sqrt(sum / size));
  }
  const top = Math.max(...loud);
  let held = 0;
  return loud.map((v, i) => {
    const near = Math.max(...loud.slice(Math.max(0, i - 2), i + 3));
    const open = v > top * 0.16 && v > near * 0.6 && held < 3;
    held = open ? held + 1 : 0;
    return open;
  });
}

/** Герой на сцене сменился: его записи — первыми в очереди. */
export function cast(scene: number): void {
  cut();
  const id = SCENES[scene]!.id;
  const own = [...clips.keys()].filter((name) => name.startsWith(`${id}_`)).sort();
  const next = SCENES[scene + 1];
  queue = [`${id}_intro`, ...own, ...(next ? [`${next.id}_intro`] : [])];
  void fetchNext();
}

/** Звук включили или выключили. */
export function voiceSwitched(): void {
  if (isMuted()) cut(); else void fetchNext();
}

async function fetchNext(): Promise<void> {
  if (busy || !settled || isMuted()) return;
  const clip = queue.map((name) => clips.get(name)).find((c) => c && !c.sound);
  if (!clip) return;
  busy = true;
  let file: ArrayBuffer;
  try {
    const answer = await fetch(clip.url, { priority: 'low' });
    if (!answer.ok) throw new Error(String(answer.status));
    file = await answer.arrayBuffer();
  } catch {
    busy = false;
    setTimeout(() => void fetchNext(), RETRY_MS);
    return;
  }
  try {
    clip.sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(file);
    clip.lips = lipsOf(clip.sound);
  } catch {
    // Браузер не знает этого формата: герой останется с бубнежом.
    clips.delete(clip.name);
  }
  busy = false;
  void fetchNext();
}

void shown.then(() => { settled = true; void fetchNext(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) cut(); });
