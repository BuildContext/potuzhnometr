// Вещи, собранные из кусков: лицо на этикетке, ведущая в телевизоре, награды на доске, офицер из торта, веер карт, рамка в рамке.
//   node tools/props.ts            все в assets/sprites
//   node tools/props.ts <папка>    ещё и PNG туда, посмотреть
// Куски рисовала модель, режет их tools/sheet.sh (приписка :part) в assets/raw/parts. Лица — готовые герои из assets/sprites.
// Слов здесь нет: их поверх кладёт игра, src/data/words.ts. Нужны rsvg-convert и magick.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MAP_REGIONS } from '../src/data/map.ts';
import { FAN } from '../src/data/words.ts';

const show = process.argv[2] && resolve(process.argv[2]);
process.chdir(new URL('..', import.meta.url).pathname);

const INK = '#2b1c12';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

interface Pic { w: number; h: number; url: string }
const loaded = new Map<string, Pic>();
/** Кусок или готовый спрайт. rsvg не читает webp, поэтому всё уходит внутрь как PNG. */
function load(name: string): Pic {
  const old = loaded.get(name);
  if (old) return old;
  const file = [`assets/raw/parts/${name}.png`, `assets/sprites/${name}.webp`, `assets/sprites/${name}.png`].find(existsSync);
  if (!file) throw new Error(`нет картинки ${name}`);
  const png = execFileSync('magick', [file, 'png:-'], { maxBuffer: 1 << 26 });
  const pic = { w: png.readUInt32BE(16), h: png.readUInt32BE(20), url: `data:image/png;base64,${png.toString('base64')}` };
  loaded.set(name, pic);
  return pic;
}
interface How { turn?: number; flip?: boolean; clip?: string }
/** Картинка целиком: левый верхний угол и ширина. */
const pic = (name: string, x: number, y: number, w: number, { turn = 0, flip = false, clip = '' }: How = {}) => {
  const { w: w0, h: h0, url } = load(name);
  const h = (w * h0) / w0;
  const move = turn || flip ? ` transform="translate(${x + w / 2} ${y + h / 2}) rotate(${turn}) scale(${flip ? -1 : 1} 1) translate(${-x - w / 2} ${-y - h / 2})"` : '';
  return `<g${clip ? ` clip-path="url(#${clip})"` : ''}><image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}"${move}/></g>`;
};
/** Часть картинки: рамка в её точках, левый верхний угол и ширина на месте. */
const part = (name: string, [bx, by, bw, bh]: readonly number[], x: number, y: number, w: number, clip = '') => {
  const { w: w0, h: h0, url } = load(name);
  return `<g${clip ? ` clip-path="url(#${clip})"` : ''}><svg x="${x}" y="${y}" width="${w}" height="${(w * bh!) / bw!}" viewBox="${bx} ${by} ${bw} ${bh}"><image href="${url}" width="${w0}" height="${h0}"/></svg></g>`;
};
/** Полоска картинки, растянутая до нужного размера: стойка, рукав, доска. */
const slice = (name: string, [bx, by, bw, bh]: readonly number[], x: number, y: number, w: number, h: number) => {
  const { w: w0, h: h0, url } = load(name);
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${bx} ${by} ${bw} ${bh}" preserveAspectRatio="none"><image href="${url}" width="${w0}" height="${h0}"/></svg>`;
};
const clip = (id: string, inner: string) => `<clipPath id="${id}">${inner}</clipPath>`;

/** Где в холсте лежит сама голова. */
const HOST = [92, 19, 456, 505];
const PUNDIT = [48, 20, 345, 508];
const DOG = [49, 139, 358, 330];

/** Собранная вещь: рамка [слева, сверху, ширина, высота], сколько точек картинки на точку рамки, рисунок. */
type Made = [box: readonly [number, number, number, number], svg: string, scale?: number];

/** Штаб Патрона с антенной. Нарисованная мачта перечёркивала палатку за ним, поэтому её верх с волнами опущен к тарелке. */
const hq = (step: 3 | 4): Made => {
  const { w, h } = load(`hq_${step}`), rect = ([x, y, dx, dy]: readonly number[]) => `<rect x="${x}" y="${y}" width="${dx}" height="${dy}"/>`;
  const [top, from, dish, down, bits] = step === 3
    ? [101, 255, 137, 100, [[262, 14, 48, 30], [310, 0, 16, 51], [325, 0, 42, 63]]] as const
    : [0, 258, 181, 86, [[266, 72, 43, 26], [309, 55, 14, 50], [323, 55, 26, 59]]] as const;
  return [[0, top, w, h - top], clip('mast', bits.map(rect).join('')) + `<g transform="translate(0 ${down})">${pic(`hq_${step}`, 0, 0, w, { clip: 'mast' })}</g>`
    + clip('house', `<path d="M0 0H${from}V${dish}H${w}V${h}H0Z"/>`) + pic(`hq_${step}`, 0, 0, w, { clip: 'house' })];
};

/** Дошка пошани: награды висят на крючках, одна за другой. */
const board = (n: number): Made => {
  const hang = [['award_1', 71, 62, 90], ['award_2', 165, 84, 88], ['award_3', 260, 84, 100], ['award_4', 354, 86, 86]] as const;
  const stamp = `${clip('mark', '<rect x="232" y="114" width="57" height="87"/>')}${part('patron_idle', [49, 139, 358, 560], 232, 113, 57, 'mark')}`;
  return [[0, 0, 434, 251], pic('board', 0, 0, 434) + hang.slice(0, n).map(([name, x, w, y]) => pic(name, x - w / 2, y, w) + (name === 'award_3' ? stamp : '')).join('')];
};

/** «Арестовалол»: краплі, потом крапельница в телевизор. Флакон на стойке крупнее нарисованного, иначе не прочитать, поэтому трубка своя. */
const drops = (): Made => [[0, 0, 297, 408], pic('drops_1', 0, 0, 319, { clip: 'jar' }) + pic('drops_1', -22, 0, 319, { clip: 'glass' })
  + clip('jar', '<rect width="222" height="408"/>') + clip('glass', '<rect x="211" y="250" width="90" height="158"/>') + part('arestovych_head', PUNDIT, 62, 196, 82)];
/** Он же без стакана: в миниигре его держит сам Арестович. */
const jar = (): Made => [[0, 0, 222, 408], pic('drops_1', 0, 0, 319, { clip: 'jar' }) + clip('jar', '<rect width="222" height="408"/>') + part('arestovych_head', PUNDIT, 62, 196, 82)];
/** Скелет и табуретка у нарисованного ведмедика сидят рядом, а на ВЛК заходят по одному. */
const alone = (name: string): Made => { const { w, h } = load(name); return [[0, 0, w, h], pic(name, 0, 0, w), Math.min(1, 520 / Math.max(w, h))]; };
const drip = (): Made => {
  const tube = 'M62 296 C62 350 118 322 146 350 C168 372 168 396 200 396', k = 1.5;
  return [[-32, 0, 306, 432], part('drops_2', [32, 0, 152, 30], 32, 0, 152) + slice('drops_2', [94, 226, 22, 44], 94, 20, 22, 380) + part('drops_2', [34, 392, 146, 40], 34, 392, 146) + part('drops_2', [194, 296, 79, 136], 194, 296, 79)
    + `<path d="${tube}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="${tube}" fill="none" stroke="#e9b98a" stroke-width="5" stroke-linecap="round"/>`
    + `<g transform="translate(${60 - 60 * k} ${30 - 30 * k}) scale(${k})">${part('drops_2', [0, 28, 121, 186], 0, 28, 121, 'bag')}${clip('bag', '<path d="M0 36 Q0 28 8 28 H113 Q121 28 121 36 V166 C121 184 104 190 90 196 V214 H30 V196 C16 190 0 184 0 166 Z"/>')}${part('arestovych_head', PUNDIT, 37, 53, 46)}</g>`
    + part('drops_2', [50, 0, 24, 34], 50, 0, 24)
    + clip('tv', '<rect x="207" y="339" width="52" height="45" rx="5"/>') + part('host_head', HOST, 213, 341, 41, 'tv')];
};

/** Последняя дверь открыта, в ней он сам. */
const exit = (): Made => [[0, 0, 199, 357], pic('exit_open', 0, 0, 199) + clip('door', '<rect x="61" y="84" width="109" height="246"/>') + pic('arestovych_idle', 64, 122, 106, { clip: 'door' })];

/** Указ: потом у края песочные часы, потом сверху дрон. Строки под словами закрашены бумагой. */
const parade = (step: number): Made => {
  const paper = `${pic('decree', 0, 0, 236)}<path d="M30 40 H205 V172 H30 Z" fill="#fff8ea"/>`;
  const clock = step > 1 ? pic('hourglass', -40, 196, 92) : '';
  const eye = step > 2 ? pic('drone', 16, -46, 204) : '';
  return [[step > 1 ? -42 : 0, step > 2 ? -48 : 0, step > 1 ? 278 : 236, step > 2 ? 388 : 340], paper + clock + eye];
};

/** Веер карт из рукава. Ноль — середина низа нарисованного рукава, карты поворачиваются вокруг середины его отверстия. Масть под значком,
 *  рисунок посередине. Рукав продолжается вниз, на FAN.arm: рука тянется из-за трибуны, поверх рычагов. */
const RED = '#c9331f';
const cards = (step: number): Made => {
  const n = step * 2;
  const { w, high, deep, rim } = FAN;
  const gem = (x: number, y: number, r: number, color = RED) => `<path d="M${x} ${y - r * 1.25} Q${x + r * 0.35} ${y - r * 0.3} ${x + r} ${y} Q${x + r * 0.35} ${y + r * 0.3} ${x} ${y + r * 1.25} Q${x - r * 0.35} ${y + r * 0.3} ${x - r} ${y} Q${x - r * 0.35} ${y - r * 0.3} ${x} ${y - r * 1.25} Z" fill="${color}" stroke="none"/>`;
  const mid = -high * 0.52;
  const faces = [
    gem(6, mid - 30, 11) + gem(6, mid + 24, 11),
    gem(6, mid - 38, 10) + gem(6, mid, 10) + gem(6, mid + 38, 10),
    pic('fly_cheese', -38, mid - 24, 82),
    pic('drone', -40, mid - 8, 86),
    part('patron_idle', DOG, -34, mid - 28, 72),
    `<g fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M-14 ${mid - 32} V${mid + 6} Q6 ${mid + 36} 26 ${mid + 6} V${mid - 32} M6 ${mid - 40} V${mid + 34} M-14 ${mid + 2} H26"/></g>`,
  ];
  const { url } = load('card');
  const fan = range(n).map((i) => `<g transform="translate(0 ${rim}) rotate(${(i - (n - 1) / 2) * FAN.turn})"><image href="${url}" x="${-w / 2}" y="${-high}" width="${w}" height="${high + deep}" preserveAspectRatio="none"/>${gem(-w / 2 + 15, -high + 37, 6, i < 2 ? RED : INK)}${faces[i]}</g>`).join('');
  const { w: w0 } = load('sleeve');
  // Нижний край с обводкой отрезан, вместо него та же ткань до самой трибуны.
  const cut = 208, low = -175 + (cut * 168) / w0;
  const sleeve = `${clip('cuffs', `<rect x="-90" y="-180" width="180" height="${low + 180}"/>`)}${pic('sleeve', -84, -175, 168, { clip: 'cuffs' })}`
    + slice('sleeve', [0, cut, w0, 12], -84, low - 0.5, 168, FAN.arm - low + 0.5);
  // Передняя стенка рукава поверх карт: они стоят в нём, а не перед ним.
  const front = clip('cuff', `<path d="M-90 ${low} V-153 H-62 A60 17 0 0 0 60 -153 H90 V${low} Z"/>`) + pic('sleeve', -84, -175, 168, { clip: 'cuff' });
  return [[-FAN.half, -FAN.tall, FAN.half * 2, FAN.tall + FAN.arm], sleeve + fan + front, 1.6];
};

/** Табличка пошире: края как есть, тянется только середина. */
const wide = (x: number, y: number, w: number, h: number) => {
  const { w: w0, h: h0 } = load('plaque');
  const cap = 62, side = (cap * h) / h0;
  return part('plaque', [0, 0, cap, h0], x, y, side) + part('plaque', [w0 - cap, 0, cap, h0], x + w - side, y, side)
    + slice('plaque', [cap, 0, w0 - 2 * cap, h0], x + side - 0.6, y, w - 2 * side + 1.2, h);
};

/** Гість на три крісла: пока никого, потом один, двоє, а потом лёг сразу на все. Табличка лица не закрывает. */
const seats = (step: number): Made => {
  const chairs = [-196, 0, 196].map((x) => pic('chair_empty', x - 107, -192, 214)).join('');
  if (!step) return [[-306, -194, 612, 198], chairs, 1.4];
  const sit = (x: number, flip: boolean) => pic('chair_arestovych', x - 92, -364, 184, { flip });
  const who = step === 1 ? sit(-196, false) : step === 2 ? sit(-196, false) + sit(0, true)
    : `<g transform="translate(-262 -92) rotate(-90)">${pic('arestovych_idle', -134, -6, 268)}</g>`;
  return [[-306, step === 3 ? -226 : -366, 612, step === 3 ? 286 : 396], chairs + who + (step === 3 ? wide(-40, -32, 330, 90) : wide(-165, -64, 330, 90)), 1.4];
};

/** Телевізор із вухами: на экране ведущая. */
const noodles = (step: number): Made => {
  const [w, h, x, y, sw, sh] = step === 3 ? [388, 254, 104, 50, 162, 122] : [285, 238, 63, 50, 154, 116];
  return [[0, 0, w!, h!], pic(`noodles_${step}`, 0, 0, w!) + clip('screen', `<rect x="${x}" y="${y}" width="${sw}" height="${sh}" rx="14"/>`)
    + part('host_head', HOST, x! + sw! / 2 - 54, y! + 3, 108, 'screen') + `<path d="M${x! + 12} ${y! + 34} Q${x! + 12} ${y! + 12} ${x! + 36} ${y! + 11}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>`];
};

/** ВЛК: сначала ведмедик, потом табуретка, потом скелет. Печати «Придатний» ставит игра. */
const fit = (step: number): Made => {
  if (step === 1) return [[0, 0, 224, 325], pic('bear', 0, 0, 224)];
  const bear = pic('bear', 0, 368 - 218, 150), stool = (x: number) => pic('stool', x, 368 - 142, 154);
  return step === 2 ? [[0, 150, 312, 218], bear + stool(158), 1.4] : [[0, 0, 462, 368], pic('skeleton', 152, 0, 158) + bear + stool(308)];
};

/** По пояс из чего-нибудь: из экрана или из торта. Край дыры закрывает всё, что ниже. */
const reserve = (): Made => [[-28, -92, 246, 420], pic('reserve_3', 0, 0, 190)
  + clip('hole', '<path d="M-40 -100 H230 V206 H150 L134 222 L140 247 L113 242 L99 256 L79 243 L51 246 L56 222 L36 206 H-40 Z"/>') + pic('officer_idle', -21, -90, 232, { clip: 'hole' })];
const cake = (): Made => [[0, -262, 325, 402], pic('cake_2', 0, 0, 325)
  + clip('hole', '<path d="M-20 -270 H345 V20 H250 A90 11 0 0 1 70 20 H-20 Z"/>') + pic('officer_idle', 57, -262, 206, { clip: 'hole' })];

/** Вывеска со скидкой: наклейка на углу. */
const sale = (): Made => [[0, 0, 358, 235], pic('signboard', 0, 0, 320) + pic('sticker', 224, 24, 130, { turn: 8 })];

/** Патрон іде на вибори: картонка, агітнамет, білборд. Пса за прилавком і під стрічкою видно лише до їхнього краю. */
const vote = (step: number): Made => {
  // Ножки длиннее нарисованных: они уходят за будку, иначе вещь висит над крышей.
  const card = `<g transform="rotate(-2 136 90)">${part('patron_idle', [44, 132, 368, 342], 54, 15, 170, 'card')}</g>`;
  if (step === 1) return [[0, 0, 283, 595], slice('vote_1', [124, 260, 34, 130], 124, 260, 34, 335) + part('vote_1', [0, 0, 283, 262], 0, 0, 283) + clip('card', '<path d="M12 12 L266 2 L268 164 L16 174 Z"/>') + card];
  const leg = (x: number) => slice('vote_2', [19, 170, 21, 100], x, 400, 21, 249);
  if (step === 2) return [[0, 0, 392, 649], leg(19) + leg(344) + pic('vote_2', 0, 0, 392) + clip('stall', '<rect x="60" y="150" width="280" height="161"/>') + part('patron_idle', [44, 132, 368, 330], 112, 163.5, 164, 'stall')];
  const long = 586;
  return [[0, 0, 443, 345 + long], slice('vote_3', [150, 200, 140, 90], 150, 200, 140, 90 + long) + part('vote_3', [0, 0, 443, 200.5], 0, 0, 443) + part('vote_3', [0, 290, 443, 55], 0, 290 + long, 443)
    + clip('field', '<rect x="19" y="19" width="404" height="150"/>') + part('patron_idle', [44, 132, 368, 330], 24, 25, 160, 'field')];
};

/** «Все добре»: вікно в стіні студії, за ним горить місто. Рулонну штору опускають просто перед димом, на ній луг і веселка.
 *  Вікно ширше за штору: пожежа визирає з боків, навіть коли опустили зовсім. Квіти посередині закрашені, там слова. */
const wallpaper = (step: number): Made => {
  const k = 0.925, w = 518 * k, x = 280 - w / 2 - 1, from = 50, y = from - 503 * k * (1 - [0.4, 0.7, 1][step - 1]!);
  const glass = (look: string) => `<rect x="-14" y="8" width="588" height="528" rx="8" ${look}/>`;
  const house = (left: number, wide: number) => part('wall_stand', [78, 133, 400, 402], left, 538 - wide * 1.005, wide);
  const plain = [[191, 391], [322, 391], [126, 425], [256, 425], [387, 425]].map(([fx, fy]) => `<circle cx="${x + (fx! - 1) * k}" cy="${y + (fy! + 2) * k}" r="${26 * k}" fill="#8fc969"/>`).join('');
  return [[-46, -24, 652, 596], '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4a4c"/><stop offset=".55" stop-color="#b0603c"/><stop offset="1" stop-color="#f0a03c"/></linearGradient>'
    + `<rect x="-40" y="-18" width="640" height="580" rx="24" fill="#22323c" stroke="${INK}" stroke-width="9"/>${glass('fill="url(#sky)"')}`
    + clip('glass', glass('')) + `<g clip-path="url(#glass)">${house(-196, 310)}${house(436, 310)}${house(80, 400)}</g>${glass(`fill="none" stroke="${INK}" stroke-width="7"`)}`
    + clip('roll', `<rect x="-40" y="${from}" width="640" height="500"/>`) + `<g clip-path="url(#roll)">${pic('wall_paper', x, y, w)}${plain}</g>`
    + clip('top', '<path d="M0 0 H560 V46 H505 V59 H49 V46 H0 Z"/>') + pic('wall_stand', 0, 0, 560, { clip: 'top' })];
};

/** Донат полетів: дрон на пончиках стоїть на табличці, потім везе обід. */
const donat = (step: number): Made => {
  if (step === 2) return [[0, 0, 368, 296], pic('board_legs', 21, 134, 326) + pic('copter', 0, 0, 368)];
  return [[0, 0, 452, 424], pic('lunch', 98, 92, 256) + pic('copter', 0, 0, 452) + pic('donuts', 141, 347, 170)];
};

/** Сидить на потоках: під трубою своя табличка, намальована замала для слова. */
const flow = (step: number): Made => {
  const [w, h, x, y, long, tall] = [[458, 289, 0, 146, 154, 56], [550, 283, 0, 142, 158, 50], [529, 298, -22, 184, 146, 48]][step - 1]!;
  const left = Math.min(0, x! - 2);
  return [[left, 0, w! - left, h!], pic(`flow_${step}`, 0, 0, w!) + wide(x!, y!, long!, tall!)];
};

/** Рамкова угода: золота рама з картини «Історичний візит», а картини немає. Рама в рамі складена з кутів і планок, щоб кути не сплющило.
 *  Планки починаються на 7 точок глибше за круглі накладки: наступна рама стає впритул до попередньої, а накладки лягають на неї. */
const FRAME = { x: 2, y: 46, w: 426, h: 311, side: 7, top: 6, wide: 38, deep: 40, corner: 50 };
interface Box { x: number; y: number; w: number; h: number; k: number }
const golden = ({ x, y, w, h, k }: Box) => {
  const { side, top, wide, deep, corner: c } = FRAME, s = c * k, over = 0.8;
  const at = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw = sw * k, dh = sh * k) => slice('visit_1', [FRAME.x + sx, FRAME.y + sy, sw, sh], dx, dy, dw, dh);
  const right = FRAME.w - side - wide, low = FRAME.h - top - deep;
  return at(c, top, 40, deep, x + s - over, y + top * k, w - 2 * s + 2 * over) + at(c, low, 40, deep, x + s - over, y + h - (top + deep) * k, w - 2 * s + 2 * over)
    + at(side, c, wide, 180, x + side * k, y + s - over, wide * k, h - 2 * s + 2 * over) + at(right, c, wide, 180, x + w - (side + wide) * k, y + s - over, wide * k, h - 2 * s + 2 * over)
    + at(0, 0, c, c, x, y) + at(FRAME.w - c, 0, c, c, x + w - s, y) + at(0, FRAME.h - c, c, c, x, y + h - s) + at(FRAME.w - c, FRAME.h - c, c, c, x + w - s, y + h - s);
};
const frames = (step: number): Made => {
  const rings = [1, 3, 6][step - 1]!, thin = step === 3 ? 0.78 : 0.76;
  let box: Box = { x: FRAME.x, y: FRAME.y, w: FRAME.w, h: FRAME.h, k: 1 };
  let svg = part('visit_1', [100, 0, 230, 52], 100, 0, 230) + part('visit_1', [58, 353.5, 316, 46.5], 58, 353.5, 316);
  const inner = (k: number) => {
    const dx = (FRAME.side + FRAME.wide) * box.k - FRAME.side * k - 1, dy = (FRAME.top + FRAME.deep) * box.k - FRAME.top * k - 1;
    return { x: box.x + dx, y: box.y + dy, w: box.w - 2 * dx, h: box.h - 2 * dy, k };
  };
  for (let i = 0; i < rings; i++) { svg += golden(box); box = inner(box.k * thin); }
  // У самій середині папірець: на ньому «Деталі згодом».
  if (step === 3) svg += `<rect x="${box.x + 7}" y="${box.y + 6}" width="${box.w - 14}" height="${box.h - 12}" fill="#fff8ea" stroke="${INK}" stroke-width="2.500"/>` + pic('rosette', 350, 18, 80);
  return [[0, 0, 432, 400], svg, 1.2];
};

/** Кіт у мішку: той самий кіт, що визирає у Патрона, й мішок партнерів. Мішок без верху затуляє його спереду, а коли кіт вистрибнув, стоїть під ним. */
const catBag = (open: boolean): Made => {
  const bag = (y: number) => part('bag_2', [0, 136, 330, 268], 5, y, 330), cat = (x: number, y: number) => pic('cat_peek', x, y, 300);
  return open ? [[0, 0, 340, 474], bag(206) + cat(20, 0)] : [[0, 4, 340, 424], cat(20, 4) + bag(160)];
};

/** Фургон до Монако: в открытом окне водій, на крыше сейф. Окно — в точках картинки шириной 1000. */
const van = (): Made => {
  const [w, high] = [1000, 698];
  return [[0, 0, w, high], pic('van', 0, 0, w) + clip('cab', '<path d="M546 276 Q546 264 558 263 L622 260 C672 259 716 302 740 358 L746 392 Q746 406 730 406 L562 399 Q548 398 547 384 Z"/>')
    + pic('van_driver', 560, 236, 150, { clip: 'cab' })];
};

/** Значок «Склади мапу»: шесть областей на листе, Донеччина ещё в руке. */
const puzzle = (): Made => {
  const [cx, cy] = MAP_REGIONS.donetsk.at;
  const piece = (d: string, fill = '#ffd45e') => `<path d="${d}" transform="translate(0 9)" fill="#a8741f"/><path d="${d}" fill="${fill}"/>`;
  const rest = Object.entries(MAP_REGIONS).filter(([id]) => id !== 'donetsk').map(([, { path }]) => piece(path)).join('');
  return [[520, 130, 520, 560], `${pic('map_paper', 540, 150, 470, { turn: -4 })}<g stroke="${INK}" stroke-width="8.5" stroke-linejoin="round">${rest}
    <path d="${MAP_REGIONS.donetsk.path}" fill="#e9f1f0" stroke-dasharray="20 14" stroke-width="7"/>
    <g transform="translate(74 58) rotate(17 ${cx} ${cy}) translate(${cx} ${cy}) scale(1.22) translate(${-cx} ${-cy})">${piece(MAP_REGIONS.donetsk.path, '#ff9a4d')}</g></g>`, 0.62];
};

const MADE: Record<string, Made> = {
  van: van(),
  hq_3: hq(3), hq_4: hq(4),
  vote_1: vote(1), vote_2: vote(2), vote_3: vote(3), wallpaper_1: wallpaper(1), wallpaper_2: wallpaper(2), wallpaper_3: wallpaper(3),
  donat_2: donat(2), donat_3: donat(3), flow_1: flow(1), flow_2: flow(2), flow_3: flow(3), frames_1: frames(1), frames_2: frames(2), frames_3: frames(3),
  board_1: board(1), board_2: board(2), board_3: board(3), board_4: board(4),
  drops_1: drops(), drops_jar: jar(), drops_2: drip(),
  fit_skeleton: alone('skeleton'), fit_stool: alone('stool'), exit_open: exit(),
  parade_1: parade(1), parade_2: parade(2), parade_3: parade(3),
  cards_1: cards(1), cards_2: cards(2), cards_3: cards(3),
  seats_0: seats(0), seats_1: seats(1), seats_2: seats(2), seats_3: seats(3),
  noodles_1: noodles(1), noodles_2: noodles(2), noodles_3: noodles(3),
  fit_1: fit(1), fit_2: fit(2), fit_3: fit(3),
  reserve_3: reserve(), cake_2: cake(), signboard_2: sale(),
  cat_bag: catBag(false), cat_out: catBag(true), map_puzzle: puzzle(),
};

const run = (cmd: string, args: string[], input?: string) => new Promise<void>((done, fail) => {
  const child = spawn(cmd, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  child.on('error', fail).on('close', (code) => (code ? fail(new Error(`${cmd}: ${code}`)) : done()));
  child.stdin.end(input);
});

const tmp = mkdtempSync(join(tmpdir(), 'props-'));
const queue = Object.entries(MADE);
try {
  await Promise.all(range(6).map(async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, [[x, y, w, h], svg, scale = 1]] = next;
      const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}">${svg}</svg>`;
      const png = join(show ?? tmp, `${name}.png`);
      await run('rsvg-convert', ['--unlimited', '-o', png], picture);
      await run('magick', [png, '-strip', '-quality', '90', '-define', 'webp:alpha-quality=100', '-define', 'webp:method=6', `assets/sprites/${name}.webp`]);
    }
  }));
  console.log(Object.keys(MADE).length);
} finally { rmSync(tmp, { recursive: true, force: true }); }
