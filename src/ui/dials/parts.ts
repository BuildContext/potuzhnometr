// Из чего собраны приборы. Холст у всех один: 400×416, середина в 200;200, ноль градусов — вверх.
// Сам прибор и его пружины — в ui/gauge.ts, здесь только рисунок.

/** Часть, которую крутит пружина. Угол идёт от from на пустой шкале до to на полной, градусы. */
export interface Hand {
  /** Класс этой части в рисунке. */
  part: string;
  from: number;
  to: number;
  /** Жёсткость и трение: тяжёлое отстаёт. */
  spring: readonly [stiffness: number, damping: number];
  /** Толчок от удара, градусов в секунду. Минус — навстречу стрелке. */
  kick?: number;
  /** На сколько заносит за края шкалы. */
  beyond?: readonly [under: number, over: number];
  /** Как дрожит у предела: 1 — как обычная стрелка, минус — в другую сторону. */
  nerve?: number;
  /** Толчок, когда разбитый прибор на миг теряет силы. */
  slip?: number;
  /** Не показывает сама, а догоняет первую часть и держится позади на столько градусов. */
  behind?: number;
  /** Появляется после стольких ремонтов. */
  since?: number;
  /** Вокруг чего крутится, если не вокруг середины. */
  pivot?: readonly [x: number, y: number];
}

export interface Dial {
  /** Он же data-dial у кнопки: по нему стили узнают прибор. */
  id: string;
  draw(): string;
  /** Первая — та, что показывает. */
  hands: Hand[];
  /** Где она стоит, когда шкала заполнена: 1 — ровно у предела, больше — за ним. */
  full: number;
  /** Прикручен к трибуне и при ×10 вздрагивает вместе с ней, а не сам по себе. */
  fixed?: boolean;
}

export const point = (r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};
export const at = (r: number, deg: number) => point(r, deg).map((n) => n.toFixed(1)).join(' ');
export const arc = (r: number, from: number, to: number) =>
  `M${at(r, from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(r, to)}`;
/** Угол для доли шкалы, если она идёт на span градусов в обе стороны от верха. */
export const spread = (span: number) => (share: number) => -span + share * 2 * span;

/** n вещей по кругу радиуса r, каждая повёрнута наружу. turn — где стоит первая. */
export const around = (n: number, r: number, inside: (i: number) => string, turn = 0) => Array.from({ length: n }, (_, i) => {
  const deg = turn + (i * 360) / n;
  const [x, y] = point(r, deg);
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg})">${inside(i)}</g>`;
}).join('');

/** Рисунок всего прибора. under — то, что за корпусом, face вздрагивает от удара. */
export const canvas = (under: string, face: string) => `<svg viewBox="0 0 400 416" aria-hidden="true">
  <g stroke="var(--ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">${under}</g>
  <g class="gauge__face" stroke="var(--ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">${face}</g></svg>`;

/** Поломка видна с этой стадии, заплатка — после стольких ремонтов. */
export const hurt = (stage: number, inside: string) => `<g class="gauge__worn" data-stage="${stage}">${inside}</g>`;
export const patch = (repairs: number, inside: string, name = '') => `<g class="gauge__worn${name && ` ${name}`}" data-patch="${repairs}">${inside}</g>`;

export const crack = (d: string) => `<path d="${d}" stroke="#fff" stroke-opacity=".75" stroke-width="5.4"/><path d="${d}" stroke-width="2.8"/>`;
export const tape = (x: number, y: number, turn: number, w: number) => `<path transform="translate(${x} ${y}) rotate(${turn})"
  d="M${-w / 2} -12 l4 6 l-4 6 l4 6 l-4 6 H${w / 2} l-4 -6 l4 -6 l-4 -6 l4 -6 Z" fill="#f6e3a6" fill-opacity=".9" stroke="#b8964a" stroke-width="2.4"/>`;

const puff = (x: number, y: number, size: number, i: number) => `<g class="gauge__puff" style="--i: ${i}"><path transform="translate(${x} ${y}) scale(${size})"
  d="M-40 20 C-62 8 -62 -20 -36 -24 C-44 -50 -12 -62 4 -46 C18 -66 52 -56 48 -30 C70 -22 66 8 42 10 C36 28 10 30 -2 18 C-12 30 -32 30 -40 20 Z" fill="#d8cfc0" stroke-width="7"/></g>`;
const coil = 'M0 0 q5 -17 11 0 t11 0 t11 0 t11 0 t11 0 t11 0';
/** Разбит совсем: дым из-за корпуса и выскочившая пружина. x, y, turn — откуда она торчит и куда. */
export const smoke = (x = 62, y = 74, turn = -140) => `${puff(306, 14, 0.62, 0)}${puff(338, -6, 0.86, 1)}${puff(322, -4, 0.7, 2)}
  <g transform="translate(${x} ${y}) rotate(${turn})"><path d="${coil}" stroke-width="10"/><path d="${coil}" stroke="#d9d0bb" stroke-width="4"/><circle cx="70" r="8" fill="#d9d0bb" stroke-width="3.5"/></g>`;

/** Дыра в стекле с трещинами вокруг. light — цвет каймы, если стекло тёмное. */
export const hole = (light = '') => `<g transform="translate(39 19) scale(.88)"><path d="M318 122 L286 116 L262 134 L240 128 L250 156 L230 176 L262 180 L274 204 L288 178 L326 182 L306 154 Z" ${light ? `fill="#0d0705" stroke="${light}" stroke-opacity=".7"` : 'fill="var(--ink)"'} stroke-width="3"/>
  ${crack('M286 116 L274 78 M262 134 L236 108 M250 156 L214 150 M274 204 L276 238 M326 182 L344 196')}</g>`;

/** Число: сколько на шкале, пределы и картонка с новым пределом. Что в нём написано, решает прибор. */
export const number = (name: 'min' | 'mid' | 'max' | 'was' | 'now', more: string) => `<text data-n="${name}" text-anchor="middle" fill="var(--ink)" stroke="none" ${more}></text>`;
/** Картонка вместо таблички: прошлый предел зачёркнут, новый дописан от руки. */
export const cardboard = (x: number, y: number) => `<g transform="rotate(5 ${x} ${y})"><image class="gauge__board" x="${x - 61}" y="${y - 48}" width="122" height="94"/>
  <g transform="translate(${x} ${y - 3})">${number('was', 'class="gauge__was" y="-11"')}
    <path class="gauge__strike" d="M-26 -14 L26 -21" stroke="#d4482d" stroke-width="4"/>${number('now', 'class="gauge__now" y="19"')}</g></g>`;
