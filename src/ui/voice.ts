// Записанные реплики героев: assets/voice/<id сцены>_intro.m4a звучит, когда герой выходит к игроку,
// _1, _2, _3… — по очереди на попапах с бонусом. Слова к ним в texts.ts, готовит записи tools/voice.sh.
// Нет _intro — герой здоровается любой из своих реплик, каждый раз другой.
// _talk_1, _talk_2… — куски, которые герой говорит на клики вместо бубнежа, под любую фразу.
// _map_1, _map_2… — что он говорит у карты. border_… — навигатор, а border_crimea — диктор вокзала: слова на карточках.
// Нет записи — герой бубнит, как раньше (sound.ts). Качаются в фоне по одной и только когда игра уже
// показалась: сначала все у текущего героя, потом заставка следующего. Без звука не качается ничего.
import { SCENES } from '../data/scenes.ts';
import { pick, shown } from './dom.ts';
import { duck, lyrics } from './music.ts';
import { duckEffects, hushMumble, isMuted, RATE, voiceOut } from './sound.ts';

const files = import.meta.glob<string>('../../assets/voice/*.m4a', {
  eager: true, query: '?url', import: 'default',
});

/** Громкость записи. Подобрана замером: речь на 9 дБ громче музыки, а вместе с критом ещё нет искажений. */
const LEVEL = 0.36;
/** Запись ещё качается или звук только включается: столько мс реплика имеет смысл, потом момент упущен. */
const PATIENCE_MS = 2500;
const RETRY_MS = 15_000;
/** Передышка после куска, мс. С ней при быстрых кликах герой говорит под каждую вторую фразу и не тараторит. */
const TALK_REST_MS = 2500;
/** Под куском музыка тише на 4 дБ, под заставкой и репликой — на 8. */
const TALK_DUCK = 0.6;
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
let now: (Line & { source: AudioBufferSourceNode; gain: GainNode; from: number; open: boolean; talk: boolean }) | null = null;
/** Что прозвучит, если успеет. */
let late: (Line & { until: number }) | null = null;
/** Какие куски ещё не звучали в этом круге, какой был последним и когда можно следующий. */
let bag: Clip[] = [];
let lastTalk: Clip | null = null;
let talkAt = 0;
/** Чем здоровались в прошлый раз. */
let greeted = '';

/** Что герой говорит на своей сцене. Слова у карты и куски на клики сюда не входят. */
const linesOf = (scene: number) => [...clips.keys()].filter((name) => name.startsWith(`${SCENES[scene]!.id}_`) && !/_(talk|map)_/.test(name)).sort();
const onMap = (scene: number) => [...clips.keys()].filter((name) => name.startsWith(`${SCENES[scene]!.id}_map_`)).sort();

/** Чем герой может поздороваться: заставкой, а если её нет — любой репликой. skip — та, что ждёт на ближайшем
 *  попапе: слышать её два раза подряд незачем. */
function greetings(scene: number, skip: number): string[] {
  const { id } = SCENES[scene]!;
  if (clips.has(`${id}_intro`)) return [`${id}_intro`];
  const own = linesOf(scene);
  const rest = own.filter((name) => name !== `${id}_${skip}` && name !== greeted);
  return rest.length ? rest : own;
}

export const canGreet = (scene: number) => !isMuted() && greetings(scene, 0).length > 0;

/** Герой здоровается. Возвращает, что звучит: 'intro' или номер реплики. null — записей нет или звук выключен. */
export function greet(scene: number, skip: number, mouth: Mouth): 'intro' | number | null {
  const names = greetings(scene, skip);
  // Сначала из скачанных: остальные могут и не успеть.
  const ready = names.filter((name) => clips.get(name)!.sound);
  const name = names.length ? pick(ready.length ? ready : names) : '';
  const part = name.split('_').at(-1)!;
  const said = part === 'intro' ? part : Number(part);
  if (!said || !sayLine(scene, said, mouth)) return null;
  greeted = name;
  return said;
}

/** Рта нет: говорит навигатор или репродуктор. */
export const noMouth: Mouth = () => {};

/** Герой говорит запись, прежняя обрывается. false — записи нет или звук выключен. */
export const sayLine = (scene: number, part: 'intro' | number, mouth: Mouth): boolean => recite(`${SCENES[scene]!.id}_${part}`, mouth);

/** То же, но запись по имени файла. */
export function recite(name: string, mouth: Mouth): boolean {
  cut();
  const clip = clips.get(name);
  if (!clip || isMuted()) return false;
  late = { clip, mouth, until: performance.now() + lyrics() + PATIENCE_MS };
  startLate();
  return true;
}

/** Герой говорит на клик следующий кусок, вразнобой и без повторов в круге. Пока отдыхает — молчит.
 *  false — кусков нет, они не скачались или звук выключен: пусть бубнит. */
export function chatter(scene: number, mouth: Mouth): boolean {
  const own = [...clips.values()].filter((c) => c.sound && c.name.startsWith(`${SCENES[scene]!.id}_talk_`));
  if (!own.length || isMuted() || !voiceOut()) return false;
  if (performance.now() < talkAt) return true;
  if (!own.includes(bag.at(-1)!)) {
    bag = own.sort(() => Math.random() - 0.5);
    if (bag.at(-1) === lastTalk) bag.reverse();
  }
  lastTalk = bag.pop()!;
  talkAt = performance.now() + lastTalk.sound!.duration * 1000 + TALK_REST_MS;
  start({ clip: lastTalk, mouth }, true);
  return true;
}

function startLate(): void {
  if (!late) return;
  const line = late;
  if (performance.now() > line.until) late = null;
  // Слова в начале песни никто не перебивает.
  else if (line.clip.sound && voiceOut() && !lyrics()) { late = null; start(line); }
}

export const talking = () => !!now || !!late;
/** Звучит целая реплика, а не кусок на клик: её слова должны стоять в облачке, пока герой не договорит. */
export const reciting = () => !!late || (!!now && !now.talk);

/** talk — это кусок на клик: щелчки под ним не стихают, иначе они были бы тихими почти всё время. */
function start({ clip, mouth }: Line, talk = false): void {
  const out = voiceOut()!;
  const c = out.context;
  hushMumble();
  const source = c.createBufferSource();
  source.buffer = clip.sound;
  const gain = c.createGain();
  gain.gain.value = LEVEL;
  source.connect(gain).connect(out);
  source.start();
  if (talk) duck(clip.sound!.duration, TALK_DUCK); else makeRoom(clip.sound!.duration);
  const line = { clip, mouth, source, gain, from: c.currentTime, open: false, talk };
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

/** Одно приветствие из возможных. */
const hello = (scene: number, skip: number) => (SCENES[scene] ? greetings(scene, skip).sort(() => Math.random() - 0.5).slice(0, 1) : []);

/** Герой на сцене сменился: его записи — первыми в очереди, за ними приветствие следующего. */
export function cast(scene: number, skip: number): void {
  cut();
  const talk = [...clips.keys()].filter((name) => name.startsWith(`${SCENES[scene]!.id}_talk_`)).sort();
  queue = [...hello(scene, skip), ...linesOf(scene), ...talk, ...hello(scene + 1, 1)];
  void fetchNext();
}

/** У карты: сначала навигатор и нынешний гость, потом тот, кто выйдет за ним, потом слова с карточек. */
export function castGuest(map: number, guest: number, next: number): void {
  cut();
  queue = [`${SCENES[map]!.id}_intro`, ...onMap(guest), ...hello(guest, 0), ...linesOf(map), ...onMap(next), ...hello(next, 0)];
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
