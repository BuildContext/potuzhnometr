import type { RowKind } from '../data/scenes.ts';
import { SCENES } from '../data/scenes.ts';

/** Что делает бонус. Называет его каждый герой по-своему, кроме more: texts.ts.
 *  more — сила клика, quote — автофарм, оба навсегда. nezlamnist — очки незламності, tranche — доход
 *  последней минуты, rush — клики ×3 на время, sale — несколько покупок дешевле. */
export type BonusId = 'more' | 'quote' | 'nezlamnist' | 'tranche' | 'rush' | 'sale';

export interface Offer {
  options: BonusId[];
  /** Сколько потуг даст tranche. Считается при появлении, чтобы число не прыгало, пока читаешь. */
  tranche: number;
}

export interface SceneState {
  levels: Partial<Record<RowKind, number>>;
  /** Строки, которые уже проявились. */
  seen: RowKind[];
  /** Набрано с открытия сцены, в потугах. Замирает, когда открыта следующая. */
  earned: number;
  /** Сколько раз шкала уже сдвинута. */
  shifts: number;
  /** Сколько раз взяты постоянные бонусы. */
  more: number;
  quote: number;
  /** Клики ×3: сколько секунд осталось. */
  rush: number;
  /** Покупки дешевле: сколько осталось. */
  sale: number;
  offer: Offer | null;
}

export interface GameState {
  version: number;
  /** В потугах. На экране делится на единицу сцены. */
  balance: number;
  nezlamnist: number;
  /** Открытые сцены по порядку. Последняя — текущий рубеж. */
  scenes: SceneState[];
  /** Какую сцену игрок сейчас видит. */
  view: number;
  /** Сколько бонусов выбрано за игру. */
  offersTaken: number;
  /** Набрано примерно за последнюю минуту, в потугах. От этого считается tranche. */
  minute: number;
  stats: {
    seconds: number;
    clicks: number;
    crits: number;
    buys: number;
    /** Сколько раз игроку пообещали «2-3 неділі». Пригодится в финале. */
    promises: number;
    /** На какой секунде игры открыта каждая сцена. */
    openedAt: number[];
  };
}

/** 2: перед Арестовичем появился Патрон, номера сцен сдвинулись. */
export const SAVE_VERSION = 2;

export function newScene(): SceneState {
  return {
    levels: {}, seen: [], earned: 0, shifts: 0, more: 0, quote: 0, rush: 0, sale: 0, offer: null,
  };
}

export function newGame(): GameState {
  return {
    version: SAVE_VERSION,
    balance: 0,
    nezlamnist: 0,
    scenes: [newScene()],
    view: 0,
    offersTaken: 0,
    minute: 0,
    stats: { seconds: 0, clicks: 0, crits: 0, buys: 0, promises: 0, openedAt: [0] },
  };
}

export const sceneDef = (index: number) => SCENES[index]!;
export const sceneAt = (state: GameState, index: number) => state.scenes[index]!;
export const lastScene = (state: GameState) => state.scenes.length - 1;
export const level = (scene: SceneState, kind: RowKind) => scene.levels[kind] ?? 0;
