// Картинки, которые уже скачаны. Сцена меняется, только когда готово всё, что на ней видно сразу:
// иначе прежний герой на секунду встаёт в рамку нового и вытягивается.
// Скачанное держим за руку: пока на картинку есть ссылка, браузер подставляет её мгновенно.
import { art } from './art.ts';
import { shown } from './dom.ts';

interface Shot { img: HTMLImageElement; loaded: Promise<void>; here: boolean }

const shots = new Map<string, Shot>();
/** Что скачать, когда сети больше нечем заняться. */
let queue: string[] = [];
let running = 0;
/** Столько картинок качается в фоне разом: музыке и голосам тоже нужна сеть. */
const LANES = 2;

function load(name: string, urgent: boolean): Shot {
  const old = shots.get(name);
  if (old) {
    if (urgent && !old.here) old.img.fetchPriority = 'high';
    return old;
  }
  const img = new Image();
  img.fetchPriority = urgent ? 'high' : 'low';
  const shot: Shot = { img, here: false, loaded: Promise.resolve() };
  shot.loaded = new Promise((done) => {
    img.onload = () => { shot.here = true; done(); };
    // Не скачалось: ждать больше нечего, а в следующий раз попробуем снова.
    img.onerror = () => { shots.delete(name); done(); };
  });
  shots.set(name, shot);
  img.src = art(name);
  return shot;
}

/** Уже скачаны все до одной. */
export const isHere = (names: Iterable<string>): boolean => [...names].every((name) => shots.get(name)?.here);

/** Скачать и раскодировать, чтобы все встали на экран в одном кадре. Не бросает: без сети игра идёт дальше.
 *  true — все на месте. */
export async function ready(names: Iterable<string>): Promise<boolean> {
  const all = await Promise.all([...new Set(names)].map(async (name) => {
    const shot = load(name, true);
    await shot.loaded;
    if (shot.here) await shot.img.decode().catch(() => {});
    return shot.here;
  }));
  return all.every(Boolean);
}

/** Пригодится потом: качается в фоне, по порядку и только когда игра уже на экране. */
export function later(names: Iterable<string>): void {
  queue = [...new Set([...names, ...queue])];
  void shown.then(pump);
}

function pump(): void {
  while (running < LANES && queue.length) {
    const name = queue.shift()!;
    if (shots.has(name)) continue;
    running++;
    void load(name, false).loaded.then(() => { running--; pump(); });
  }
}

/** Игрок бережёт трафик: чего не видно, того не качаем. */
export const saving = (): boolean => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
