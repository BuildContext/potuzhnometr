// Картинка по имени: настоящий спрайт из assets/sprites, а пока его нет — рисунок кодом.
import { portrait, SCENES, type CastMember } from '../data/scenes.ts';
import { hasLeft } from '../game/economy.ts';
import { level, type GameState } from '../game/state.ts';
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

/** Кто из партнёров сейчас на трибуне: следующий выходит с каждым уровнем «Ривка». */
function castOf(state: GameState, index: number): CastMember | undefined {
  const { cast } = SCENES[index]!;
  const scene = state.scenes[index];
  return cast?.[Math.min(scene ? level(scene, 'dash') : 0, cast.length - 1)];
}

/** Кто на этой сцене прямо сейчас. Міндіч уехал — остаётся кресло с табличкой. */
export const heroOf = (state: GameState, index: number): string => {
  const { hero, silent } = SCENES[index]!;
  return silent && hasLeft(state) ? `${hero}_gone` : castOf(state, index)?.hero ?? hero;
};

/** С чего начинаются имена его записей. */
export const voiceOf = (state: GameState, index: number): string => castOf(state, index)?.voice ?? SCENES[index]!.id;

/** В каком он образе. Меняется с каждым уровнем «Ривка», а кто стареет, тот ещё и с каждым кругом. */
export function lookOf(state: GameState, index: number): string {
  const { looks, ages } = SCENES[index]!;
  const scene = state.scenes[index];
  const worn = (scene ? level(scene, 'dash') : 0) + (ages ? state.season : 0);
  return (looks && worn > 0 && looks[Math.min(worn, looks.length) - 1]) || heroOf(state, index);
}

/** Портрет в кружке: тоже в нынешнем образе, если тот нарисован целиком. */
export function faceOf(state: GameState, index: number): string {
  const scene = SCENES[index]!;
  if (scene.portrait) return scene.portrait;
  const look = `${lookOf(state, index)}_idle`;
  // Пустое кресло нарисовано кодом, остальные образы бывают только картинкой.
  return scene.silent || hasSprite(look) ? look : portrait(scene);
}
