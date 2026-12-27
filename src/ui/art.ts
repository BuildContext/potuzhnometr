// Картинка по имени: настоящий спрайт из assets/sprites, а пока его нет — рисованная заглушка.
import { portrait, SCENES } from '../data/scenes.ts';
import type { GameState } from '../game/state.ts';
import { FACES } from './faces.ts';
import { placeholder } from './placeholders.ts';

const files = import.meta.glob<string>('../../assets/sprites/*.{png,webp}', {
  eager: true, query: '?url', import: 'default',
});
const sprites = new Map(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]),
);

export const hasSprite = (name: string) => sprites.has(name);
/** Своё есть: картинка или нарисованные рот и веки. Иначе часть берётся у основного образа. */
export const hasOwn = (name: string) => sprites.has(name) || name in FACES;

export const art = (name: string): string => sprites.get(name) ?? placeholder(name);

/** Кто на этой сцене прямо сейчас. С первой плёнкой Міндіч уезжает, остаётся кресло с табличкой. */
export const heroOf = (state: GameState, index: number): string => {
  const { hero, silent } = SCENES[index]!;
  return silent && state.cases.tapes > 0 ? `${hero}_gone` : hero;
};

export const faceOf = (state: GameState, index: number): string =>
  (SCENES[index]!.silent ? `${heroOf(state, index)}_idle` : portrait(SCENES[index]!));
