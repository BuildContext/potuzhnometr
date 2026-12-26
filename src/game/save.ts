// Сохранение: JSON с номером версии. Сам localStorage трогает только src/ui.
import { UNIT_STEP } from '../data/balance.ts';
import { SCENES } from '../data/scenes.ts';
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

/** Версия 1 начиналась с Арестовича. Теперь перед ним Патрон: его сцена считается пройденной.
 *  Единица Арестовича стала в 1000 раз больше, поэтому числа растут во столько же, а на экране они прежние. */
function addWarmUp(old: GameState): GameState {
  const grow = (value: unknown) => num(value) * UNIT_STEP;
  return {
    ...old,
    version: 2,
    balance: grow(old.balance),
    minute: grow(old.minute),
    view: num(old.view) + 1,
    scenes: [
      { ...newScene(), earned: SCENES[0]!.next.price },
      ...old.scenes.map((scene) => ({
        ...scene,
        earned: grow(scene.earned),
        offer: scene.offer ? { ...scene.offer, tranche: grow(scene.offer.tranche) } : null,
      })),
    ],
    stats: { ...old.stats, openedAt: [0, ...(old.stats?.openedAt ?? [0])] },
  };
}

/** Читает сохранение. Битое или чужое возвращает null: тогда игра начнётся с нуля. */
export function deserialize(json: string | null, now: number):
  { state: GameState; away: number } | null {
  if (!json) return null;
  try {
    const file = JSON.parse(json) as SaveFile;
    let raw = file.state;
    if (!Array.isArray(raw?.scenes) || !raw.scenes.length) return null;
    if (raw.version === 1) raw = addWarmUp(raw);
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
      scenes,
      view: Math.min(num(raw.view), scenes.length - 1),
      minute: num(raw.minute),
      stats: { ...fresh.stats, ...raw.stats },
    };
    return { state, away: Math.max(0, (now - num(file.savedAt, now)) / 1000) };
  } catch {
    return null;
  }
}
