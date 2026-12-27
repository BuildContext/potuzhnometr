// Картка «Мої 2-3 неділі тривали…»: рисуется на холсте и уходит в системное меню «Поделиться». Где его нет, скачивается.
import { SCENES } from '../data/scenes.ts';
import { ENDING_TEXTS, SEASONS, T } from '../data/texts.ts';
import type { EndingId, GameState } from '../game/state.ts';
import { art, faceOf } from './art.ts';
import { h } from './dom.ts';
import { duration, full, plural } from './format.ts';

const SIZE = 1080;
const INK = '#2b1c12';
const PAPER = '#fbeed3';
const DISPLAY = '"Dela Gothic One", "Rubik Variable", sans-serif';
const BODY = '"Rubik Variable", sans-serif';

/** Сколько длились эти «2-3 неділі» на самом деле. */
export const realTime = ({ stats }: GameState) => duration(stats.finishedAt ?? stats.seconds);

const load = (name: string) => new Promise<HTMLImageElement>((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => fail(new Error(name));
  img.src = art(name);
});

/** Подбирает размер, с которым текст влезает в ширину. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: string, size: number, width: number): number {
  ctx.font = `${size}px ${font}`;
  const shown = Math.min(size, (size * width) / ctx.measureText(text).width);
  ctx.font = `${shown}px ${font}`;
  return shown;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, hgt: number, r: number, fill: string, line = 0): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, hgt, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!line) return;
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** Картка 1080×1080. Ссылка на игру стоит внизу: картинку пересылают и без текста. */
export async function drawCard(state: GameState, ending: EndingId): Promise<Blob> {
  const { word } = SEASONS[state.season]!;
  const title = T.shareTitle(word);
  const crew = SCENES.slice(0, -1).flatMap(({ silent }, i) => (silent ? [] : [faceOf(state, i)]));
  const [bg, table, ...faces] = await Promise.all([`final_${ending}`, 'cafe_table', ...crew].map(load));
  // Холст сам шрифт не загружает.
  await Promise.all([document.fonts.load(`40px ${DISPLAY}`, title), document.fonts.load(`600 40px ${BODY}`, `${title} abc`)]);
  const canvas = h('canvas', { width: SIZE, height: SIZE });
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';

  const grow = Math.max(SIZE / bg!.width, SIZE / bg!.height);
  ctx.drawImage(bg!, (SIZE - bg!.width * grow) / 2, SIZE - bg!.height * grow, bg!.width * grow, bg!.height * grow);

  // Компания за столиком, по грудь: ноги под полосой со ссылкой.
  const each = (SIZE + 60) / faces.length;
  faces.forEach((face, i) => {
    const w = 236;
    ctx.drawImage(face, each * (i + 0.5) - 30 - w / 2, 660 + (i % 2) * 34, w, (w * face.height) / face.width);
  });
  ctx.drawImage(table!, SIZE / 2 - 140, 838, 280, (280 * table!.height) / table!.width);

  box(ctx, 58, 66, SIZE - 116, 562, 40, INK);
  box(ctx, 58, 52, SIZE - 116, 562, 40, PAPER, 11);
  ctx.fillStyle = INK;
  fit(ctx, title, DISPLAY, 52, 860);
  ctx.fillText(title, SIZE / 2, 146);
  const time = realTime(state);
  ctx.fillStyle = '#b2371f';
  const size = fit(ctx, time, DISPLAY, 168, 860);
  ctx.fillText(time, SIZE / 2, 252 + size * 0.36);

  const { title: name } = ENDING_TEXTS[ending];
  fit(ctx, name, DISPLAY, 44, 620);
  const wide = ctx.measureText(name).width + 64;
  box(ctx, (SIZE - wide) / 2, 366, wide, 74, 18, '#eda62b', 7);
  ctx.fillStyle = INK;
  ctx.fillText(name, SIZE / 2, 418);

  const { stats } = state;
  ([[stats.promises, T.sharePromised], [stats.clicks, T.shareClicks], [state.medals.length, T.shareMedals]] as const).forEach(([n, words], i) => {
    const x = 238 + i * 302;
    ctx.fillStyle = INK;
    fit(ctx, full(n), DISPLAY, 58, 270);
    ctx.fillText(full(n), x, 526);
    ctx.font = `600 31px ${BODY}`;
    ctx.fillStyle = '#5c4632';
    ctx.fillText(plural(n, words), x, 568);
  });

  ctx.fillStyle = INK;
  ctx.fillRect(0, SIZE - 92, SIZE, 92);
  ctx.fillStyle = '#ffc34d';
  const line = `${T.title} · ${link().replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  fit(ctx, line, BODY, 38, SIZE - 90);
  ctx.fillText(line, SIZE / 2, SIZE - 33);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('холст'))), 'image/jpeg', 0.9));
}

/** Адрес игры без лишнего: ни ?dev, ни якоря. */
const link = () => location.origin + location.pathname;

/** true — ушло в меню «Поделиться», false — картинка скачана. */
export async function share(card: Promise<Blob>, text: string): Promise<boolean> {
  const file = new File([await card], 'potuzhnometr.jpg', { type: 'image/jpeg' });
  const data = { files: [file], text: `${text} ${link()}` };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return true;
    } catch (error) {
      // Передумал — тоже ответ. Остальное значит, что меню не вышло: пусть будет хотя бы картинка.
      if ((error as Error).name === 'AbortError') return true;
    }
  }
  const href = URL.createObjectURL(file);
  h('a', { href, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
  return false;
}
