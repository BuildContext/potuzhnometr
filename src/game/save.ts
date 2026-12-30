// Сохранение: JSON с номером версии. Сам localStorage трогает только src/ui.
import { REGIONS, SEASON_MULT, STEPS, UNIT_STEP } from '../data/balance.ts';
import { SCENES } from '../data/scenes.ts';
import { FOLDER_SCENE } from './economy.ts';
import { endingOf } from './endings.ts';
import { newGame, newScene, SAVE_VERSION, type GameState } from './state.ts';

export const SAVE_KEY = 'potuzhnometr.save';

interface SaveFile {
  savedAt: number;
  state: GameState;
}

export const serialize = (state: GameState, now: number): string =>
  JSON.stringify({ savedAt: now, state } satisfies SaveFile);

const num = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;

/** Между сценами появилась новая, с номером at. Кто её уже прошёл, для того она пройдена.
 *  Единицы сцен после неё стали в 1000 раз больше, поэтому числа растут во столько же, а на экране они прежние. */
function insertScene(old: GameState, at: number): GameState {
  if (old.scenes.length <= at) return old;
  const grow = (value: unknown) => num(value) * UNIT_STEP;
  const view = num(old.view);
  const openedAt = old.stats?.openedAt ?? [0];
  return {
    ...old,
    balance: grow(old.balance),
    minute: grow(old.minute),
    view: view >= at ? view + 1 : view,
    scenes: [
      ...old.scenes.slice(0, at),
      { ...newScene(), earned: SCENES[at]!.next!.price * UNIT_STEP ** at },
      ...old.scenes.slice(at).map((scene) => ({
        ...scene,
        earned: grow(scene.earned),
        offer: scene.offer ? { ...scene.offer, tranche: grow(scene.offer.tranche) } : null,
      })),
    ],
    stats: { ...old.stats, openedAt: [...openedAt.slice(0, at), openedAt[at] ?? 0, ...openedAt.slice(at)] },
  };
}

/** Что изменилось с каждой версией. Поля, которых раньше не было, берутся из новой игры. */
const UPGRADES: Record<number, (old: GameState) => GameState> = {
  // Игра начиналась с Арестовича, теперь перед ним Патрон.
  1: (old) => insertScene(old, 0),
  // Появились гідність и карта: пройденное не меняется.
  2: (old) => old,
  // Перед картой вышел Міндіч.
  3: (old) => insertScene(old, FOLDER_SCENE),
};

/** Читает сохранение. Битое или чужое возвращает null: тогда игра начнётся с нуля. */
export function deserialize(json: string | null, now: number):
  { state: GameState; away: number } | null {
  if (!json) return null;
  try {
    const file = JSON.parse(json) as SaveFile;
    let raw = file.state;
    if (!Array.isArray(raw?.scenes) || !raw.scenes.length) return null;
    for (let version = raw.version; version < SAVE_VERSION; version++) {
      const upgrade = UPGRADES[version];
      if (!upgrade) return null;
      raw = { ...upgrade(raw), version: version + 1 };
    }
    if (raw.version !== SAVE_VERSION) return null;
    const fresh = newGame();
    const scenes = raw.scenes.slice(0, SCENES.length).map((scene) => ({
      ...newScene(),
      ...scene,
      earned: num(scene.earned),
      shifts: num(scene.shifts),
    }));
    const state: GameState = {
      ...fresh,
      ...raw,
      balance: num(raw.balance),
      nezlamnist: num(raw.nezlamnist),
      hidnist: num(raw.hidnist),
      regions: Math.min(num(raw.regions), REGIONS.length),
      step: Math.min(num(raw.step), STEPS.length - 1),
      season: Math.min(num(raw.season), SEASON_MULT.length - 1),
      medals: Array.isArray(raw.medals) ? raw.medals : [],
      endings: Array.isArray(raw.endings) ? raw.endings : [],
      minis: { ...raw.minis },
      lore: Array.isArray(raw.lore) ? raw.lore : [],
      scenes,
      view: Math.min(num(raw.view), scenes.length - 1),
      minute: num(raw.minute),
      timers: { ...fresh.timers, ...raw.timers },
      cases: { ...fresh.cases, ...raw.cases },
      levers: { ...fresh.levers, ...raw.levers },
      events: { ...fresh.events, ...raw.events, active: null },
      quiz: { ...fresh.quiz, ...raw.quiz },
      stats: { ...fresh.stats, ...raw.stats },
    };
    // Финал досмотрели, когда концовка была одна на всех.
    if (state.free && !state.endings.length) state.endings.push(endingOf(state));
    return { state, away: Math.max(0, (now - num(file.savedAt, now)) / 1000) };
  } catch {
    return null;
  }
}
