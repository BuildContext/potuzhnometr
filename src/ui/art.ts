// Картинка по имени: настоящий спрайт из assets/sprites, а пока его нет — рисованная заглушка.
import { placeholder } from './placeholders.ts';

const files = import.meta.glob<string>('../../assets/sprites/*.{png,webp}', {
  eager: true, query: '?url', import: 'default',
});
const sprites = new Map(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]),
);

export const hasSprite = (name: string) => sprites.has(name);

export const art = (name: string): string => sprites.get(name) ?? placeholder(name);
